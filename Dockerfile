# ── Use a lean Python 3.11 footprint ──────────────────────────────────────────
FROM python:3.11-slim

# ── Prevent Python from buffering stdout/stderr ────────────────────────────────
ENV PYTHONUNBUFFERED=1
ENV PYTHONDONTWRITEBYTECODE=1
ENV APP_HOME=/app

WORKDIR $APP_HOME

# ── Install system dependencies ────────────────────────────────────────────────
# build-essential: needed for some Python package compilations (e.g. chromadb, hnswlib)
# supervisor:      multi-process manager (runs FastAPI + Streamlit in single container)
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    supervisor \
    curl \
    && rm -rf /var/lib/apt/lists/*

# ── Install Python dependencies ────────────────────────────────────────────────
# Copied first to leverage Docker layer caching on rebuilds
COPY backend/requirements.txt .
RUN pip install --no-cache-dir --upgrade pip && \
    pip install --no-cache-dir -r requirements.txt

# ── Pre-download HuggingFace SentenceTransformer weights ──────────────────────
# Running at build time prevents cold-start download latency on Cloud Run
RUN python -c "\
from sentence_transformers import SentenceTransformer; \
print('Downloading all-MiniLM-L6-v2...'); \
model = SentenceTransformer('sentence-transformers/all-MiniLM-L6-v2'); \
print('Model downloaded successfully.')"

# ── Copy application source files ──────────────────────────────────────────────
COPY . .

# ── Copy supervisord configuration ────────────────────────────────────────────
COPY supervisord.conf /etc/supervisor/conf.d/nexus.conf

# ── Create directory for ChromaDB persistence ─────────────────────────────────
RUN mkdir -p /tmp/chroma_db

# ── Set PYTHONPATH so backend package imports resolve correctly ────────────────
ENV PYTHONPATH=/app

# ── Cloud Run receives traffic on port 8080 ───────────────────────────────────
# Streamlit (8080) = public | FastAPI (8081) = internal API
EXPOSE 8080

# ── Healthcheck for container orchestration ────────────────────────────────────
HEALTHCHECK --interval=30s --timeout=10s --start-period=60s --retries=3 \
    CMD curl -f http://localhost:8081/health || exit 1

# ── Launch both processes via supervisord ─────────────────────────────────────
CMD ["/usr/bin/supervisord", "-c", "/etc/supervisor/conf.d/nexus.conf"]
