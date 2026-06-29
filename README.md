# ⚡ NexusAgent – Autonomous Task-Execution Companion

> **Hackathon Track:** Problem Statement 1 – The Last-Minute Life Saver  
> **Stack:** LangGraph · Gemini 2.5 Flash · SentenceTransformers · ChromaDB · FastAPI · Streamlit  
> **Deployment:** Google Cloud Run

---

## What it does

NexusAgent transforms chaotic, panicked user input (voice dumps, unformatted notes, brain dumps) into a concrete **10-minute activation plan** using a stateful 4-node LangGraph pipeline with self-correction.

```
[Chaotic Input]
      │
      ▼
 Node 1: Ingest Parser        ← gemini-2.5-flash + structured JSON output
      │
      ▼
 Node 2: Context RAG Pull     ← all-MiniLM-L6-v2 + ChromaDB cosine similarity
      │
      ▼
 Node 3: Action Planner       ← gemini-2.5-flash + thinking_budget=8192
      │
      ▼
 Node 4: Verification Loop    ← passive-language heuristics
      │
      ├─► [PASS]  ──────────────────────────────► Output to UI
      └─► [FAIL]  ─── (max 3 retries) ──────────► Re-plan with strict prompting
```

---

## Project Structure

```
vibe-coding/
├── backend/
│   ├── main.py                # FastAPI app (port 8081 internal)
│   ├── graph/
│   │   ├── state.py           # AgentState TypedDict
│   │   ├── nodes.py           # 4 LangGraph node functions
│   │   └── graph.py           # Compiled StateGraph
│   └── rag/
│       └── store.py           # ChromaDB + SentenceTransformer RAG
├── frontend/
│   └── app.py                 # Streamlit dashboard (port 8080)
├── Dockerfile                 # Multi-process container (supervisord)
├── supervisord.conf           # FastAPI + Streamlit process management
├── deploy.sh                  # GCP Cloud Run deployment script
├── .env.example               # Environment variable template
└── README.md
```

---

## Quick Start (Local)

### 1. Prerequisites

- Python 3.11+
- A [Google AI Studio](https://aistudio.google.com/apikey) API key

### 2. Install dependencies

```bash
pip install -r backend/requirements.txt
```

### 3. Configure environment

```bash
cp .env.example .env
# Edit .env and set your GEMINI_API_KEY
```

### 4. Run FastAPI backend

```bash
# From the project root (vibe-coding/)
uvicorn backend.main:app --host 0.0.0.0 --port 8081 --reload
```

### 5. Run Streamlit frontend (new terminal)

```bash
streamlit run frontend/app.py --server.port 8080
```

### 6. Open the dashboard

Navigate to [http://localhost:8080](http://localhost:8080)

The Streamlit sidebar lets you configure the API URL (`http://localhost:8081` by default).

---

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET`  | `/health` | Cloud Run liveness probe |
| `GET`  | `/graph-info` | LangGraph topology metadata |
| `POST` | `/run-agent` | Execute full pipeline |
| `POST` | `/seed-rag` | Add custom documents to RAG store |
| `GET`  | `/docs` | Auto-generated Swagger UI |

### Example `/run-agent` request

```bash
curl -X POST http://localhost:8081/run-agent \
  -H "Content-Type: application/json" \
  -d '{
    "chaos_input": "oh god its 11pm i have ml project due at 8am tomorrow havent started the model yet also need to submit history essay by noon and manager wants API endpoint working before standup at 10"
  }'
```

---

## Cloud Run Deployment

### Prerequisites
- [Google Cloud CLI](https://cloud.google.com/sdk/docs/install) installed
- Project with billing enabled

### Deploy

```bash
# Set your API key in the environment
export GEMINI_API_KEY="your_actual_key"

# Run the deployment script
chmod +x deploy.sh
./deploy.sh YOUR_GCP_PROJECT_ID us-central1
```

The script will:
1. Enable required Google Cloud APIs
2. Build the container via Cloud Build
3. Deploy to Cloud Run (2 vCPU / 2 GB RAM)
4. Print the live service URL

### Architecture on Cloud Run

```
Internet → Cloud Run (port 8080)
                │
                ▼
         Streamlit UI
         (frontend/app.py)
                │
                ▼ localhost:8081
         FastAPI Backend
         (backend/main.py)
                │
         ┌──────┴──────┐
         ▼             ▼
    LangGraph      ChromaDB
    Pipeline      (in-memory)
```

---

## Technical Details

### Node 1 – Ingest Parser
- Model: `gemini-2.5-flash`
- Config: `response_mime_type="application/json"` for guaranteed structured output
- Output: `extracted_tasks[]` sorted by `urgency_score` (1–10)

### Node 2 – Context RAG Pull
- Embedding: `sentence-transformers/all-MiniLM-L6-v2` (384-dim, runs locally)
- Vector Store: ChromaDB with HNSW cosine similarity index
- Returns: Top-2 semantically matching documents

### Node 3 – Action Planner
- Model: `gemini-2.5-flash`
- Config: `thinking_config=ThinkingConfig(thinking_budget=8192)`
- Output: 10-minute micro-step + structural asset (boilerplate/template)
- On retry: injects `STRICT MODE` prompt addendum

### Node 4 – Verification Loop
- Regex heuristics check for passive language patterns (11 patterns)
- Checks for concrete action indicators (6 patterns)
- Routes back to Node 3 if failed, up to max 3 total iterations

---

## Sample Inputs to Try

**ML Project Emergency:**
> "oh god its 11pm i have a machine learning project due at 8am tomorrow haven't even started the model yet need to do data preprocessing feature engineering train a classifier and write the analysis report also need to submit the history essay by noon..."

**Exam Panic:**
> "finals week and i have organic chemistry exam friday morning three chapters of reaction mechanisms i haven't reviewed plus the stats homework due tonight that counts for 15 percent of grade..."

**Work Sprint:**
> "quarterly review presentation is tomorrow 9am and i have nothing prepared need to pull Q3 metrics build the slides and email the exec summary also the client meeting notes still need to be formatted..."
