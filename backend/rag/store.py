"""
RAG Store – ChromaDB + SentenceTransformer (all-MiniLM-L6-v2) vector knowledge base.

Provides semantic retrieval of reference documents to ground the action planner.
The embedding model runs fully locally (no external API calls for embeddings).
"""

import logging
import os
from typing import List

import chromadb
from chromadb.config import Settings
from sentence_transformers import SentenceTransformer

logger = logging.getLogger(__name__)

# --------------------------------------------------------------------------- #
# Seed documents – realistic templates for common deadline scenarios           #
# --------------------------------------------------------------------------- #
SEED_DOCUMENTS = [
    {
        "id": "ml_project_template",
        "content": """MACHINE LEARNING PROJECT STARTER TEMPLATE
Project Structure:
  ml_project/
  ├── data/          # raw + processed datasets
  ├── notebooks/     # exploratory analysis
  ├── src/
  │   ├── preprocess.py
  │   ├── train.py
  │   └── evaluate.py
  ├── models/        # saved checkpoints
  ├── requirements.txt
  └── README.md

10-Minute Quickstart:
  1. `mkdir ml_project && cd ml_project`
  2. `python -m venv venv && source venv/bin/activate`
  3. `pip install scikit-learn pandas numpy matplotlib`
  4. Open notebooks/01_explore.ipynb and load your dataset with pd.read_csv()

Common Baseline Model (copy-paste ready):
```python
from sklearn.ensemble import RandomForestClassifier
from sklearn.model_selection import train_test_split
from sklearn.metrics import classification_report
import pandas as pd

df = pd.read_csv("data/dataset.csv")
X, y = df.drop("target", axis=1), df["target"]
X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)
model = RandomForestClassifier(n_estimators=100, random_state=42)
model.fit(X_train, y_train)
print(classification_report(y_test, model.predict(X_test)))
```""",
        "metadata": {"category": "machine_learning", "type": "template"},
    },
    {
        "id": "neural_network_boilerplate",
        "content": """PYTORCH NEURAL NETWORK BOILERPLATE
Instant PyTorch classifier scaffold:
```python
import torch
import torch.nn as nn
import torch.optim as optim

class SimpleNet(nn.Module):
    def __init__(self, input_size, hidden_size, num_classes):
        super().__init__()
        self.layers = nn.Sequential(
            nn.Linear(input_size, hidden_size),
            nn.ReLU(),
            nn.Dropout(0.3),
            nn.Linear(hidden_size, num_classes)
        )
    def forward(self, x):
        return self.layers(x)

# Instantiate
model = SimpleNet(input_size=784, hidden_size=256, num_classes=10)
optimizer = optim.Adam(model.parameters(), lr=1e-3)
criterion = nn.CrossEntropyLoss()

# Training loop skeleton
for epoch in range(10):
    for X_batch, y_batch in dataloader:
        optimizer.zero_grad()
        loss = criterion(model(X_batch), y_batch)
        loss.backward()
        optimizer.step()
    print(f"Epoch {epoch+1}: loss={loss.item():.4f}")
```
Key hyperparameters to tune first: learning_rate, hidden_size, dropout rate.""",
        "metadata": {"category": "machine_learning", "type": "boilerplate"},
    },
    {
        "id": "essay_framework",
        "content": """ACADEMIC ESSAY WRITING FRAMEWORK
5-Paragraph Essay Structure (adaptable to longer essays):

INTRODUCTION (write this LAST):
  - Hook: 1-2 sentences grabbing attention
  - Context: 2-3 sentences of background
  - Thesis: 1 clear, arguable claim sentence

BODY PARAGRAPHS (repeat for each point):
  - Topic sentence: states the paragraph's main point
  - Evidence: quote or data with citation
  - Analysis: YOUR interpretation (2-3 sentences minimum)
  - Transition: bridge to next paragraph

CONCLUSION:
  - Restate thesis (different words)
  - Summarize 3 key points in 1 sentence each
  - Broader implication / call to action

10-Minute Start Protocol:
  1. Write your thesis first (one sentence only)
  2. List 3 supporting evidence points as bullet points
  3. Expand each bullet into 3 sentences
  4. Add intro + conclusion AFTER body is done""",
        "metadata": {"category": "writing", "type": "framework"},
    },
    {
        "id": "presentation_slide_deck",
        "content": """SLIDE DECK STRUCTURE TEMPLATE
10-Slide Conference/Class Presentation Framework:
  Slide 1: Title + Your Name + Date
  Slide 2: Problem Statement (1 pain point, 1 statistic)
  Slide 3: Why It Matters (audience relevance)
  Slide 4: Your Solution / Thesis
  Slide 5: Evidence Point 1 (data/chart)
  Slide 6: Evidence Point 2 (case study or example)
  Slide 7: Evidence Point 3 (comparison or trend)
  Slide 8: Limitations / Counter-arguments (shows credibility)
  Slide 9: Key Takeaways (3 bullet points MAX)
  Slide 10: Q&A + References

Design Rules:
  - Max 6 words per bullet
  - One idea per slide
  - Use contrast: dark background + light text
  - Every slide needs a visual element""",
        "metadata": {"category": "presentation", "type": "framework"},
    },
    {
        "id": "data_analysis_python",
        "content": """DATA ANALYSIS QUICK START (Pandas + Matplotlib)
```python
import pandas as pd
import matplotlib.pyplot as plt
import seaborn as sns

# Load and inspect
df = pd.read_csv("data.csv")
print(df.shape, df.dtypes, df.isnull().sum())

# Clean
df.dropna(subset=["target_column"], inplace=True)
df["date"] = pd.to_datetime(df["date"])

# Explore
print(df.describe())
sns.pairplot(df, hue="target_column")
plt.savefig("exploration.png", dpi=150)

# Correlation heatmap
plt.figure(figsize=(10, 8))
sns.heatmap(df.corr(numeric_only=True), annot=True, cmap="coolwarm")
plt.tight_layout()
plt.savefig("correlation.png", dpi=150)
```
First 10 minutes: run this script → identify top 3 correlated features → build baseline model.""",
        "metadata": {"category": "data_science", "type": "boilerplate"},
    },
    {
        "id": "api_development_fastapi",
        "content": """FASTAPI QUICK-START BOILERPLATE
```python
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from typing import List, Optional
import uvicorn

app = FastAPI(title="My API", version="1.0.0")

class Item(BaseModel):
    name: str
    value: float
    tags: Optional[List[str]] = []

@app.get("/health")
def health():
    return {"status": "ok"}

@app.post("/items", response_model=Item)
def create_item(item: Item):
    # Add your DB logic here
    return item

@app.get("/items/{item_id}")
def get_item(item_id: int):
    raise HTTPException(status_code=404, detail="Item not found")

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000)
```
Run: `uvicorn main:app --reload`
Docs auto-generated at: http://localhost:8000/docs""",
        "metadata": {"category": "software_engineering", "type": "boilerplate"},
    },
    {
        "id": "research_paper_outline",
        "content": """RESEARCH PAPER OUTLINE TEMPLATE
Standard 8-section research paper structure:

1. ABSTRACT (write last – 150-250 words)
   Problem → Method → Results → Conclusion

2. INTRODUCTION
   - Background and motivation
   - Research gap / problem statement
   - Objectives and contributions (numbered list)

3. RELATED WORK
   - Group into 2-3 thematic clusters
   - End each cluster: "Our work differs by..."

4. METHODOLOGY
   - Dataset description + statistics
   - Model/algorithm architecture diagram
   - Evaluation metrics (justify each choice)

5. EXPERIMENTS
   - Baseline comparisons
   - Ablation study setup

6. RESULTS & DISCUSSION
   - Tables: metrics comparison
   - Analysis: why your approach works

7. LIMITATIONS & FUTURE WORK
   - Be honest: 3-4 genuine limitations

8. CONCLUSION
   - One paragraph: summarize contributions

Citation format: IEEE, APA, or ACM – pick ONE and stick to it.""",
        "metadata": {"category": "research", "type": "framework"},
    },
    {
        "id": "database_sql_quickstart",
        "content": """SQL DATABASE DESIGN QUICKSTART
Minimum viable schema for most projects:
```sql
-- Users table (almost always needed)
CREATE TABLE users (
    id          SERIAL PRIMARY KEY,
    email       VARCHAR(255) UNIQUE NOT NULL,
    name        VARCHAR(100) NOT NULL,
    created_at  TIMESTAMP DEFAULT NOW()
);

-- Generic items/content table
CREATE TABLE items (
    id          SERIAL PRIMARY KEY,
    user_id     INTEGER REFERENCES users(id) ON DELETE CASCADE,
    title       VARCHAR(500) NOT NULL,
    content     TEXT,
    status      VARCHAR(50) DEFAULT 'active',
    created_at  TIMESTAMP DEFAULT NOW(),
    updated_at  TIMESTAMP DEFAULT NOW()
);

-- Index for performance
CREATE INDEX idx_items_user_id ON items(user_id);
CREATE INDEX idx_items_status  ON items(status);

-- Quick query patterns
-- Get all items for user:
SELECT * FROM items WHERE user_id = $1 ORDER BY created_at DESC;
-- Full-text search:
SELECT * FROM items WHERE to_tsvector(content) @@ plainto_tsquery($1);
```""",
        "metadata": {"category": "software_engineering", "type": "boilerplate"},
    },
    {
        "id": "study_guide_framework",
        "content": """LAST-MINUTE EXAM STUDY FRAMEWORK
Active Recall Method (proven most effective):

Phase 1 – TRIAGE (10 minutes):
  1. Scan all topics → mark as: Know / Fuzzy / Blank
  2. Rank Blank > Fuzzy > Know for study priority

Phase 2 – RAPID ABSORPTION (per topic, 15 min each):
  1. Read once without stopping (don't highlight)
  2. Close notes → write everything you remember
  3. Check gaps → re-read only missed parts
  4. Create one-line summary sentence

Phase 3 – ACTIVE PRACTICE (remaining time):
  - Do past exam questions (not re-reading)
  - Explain concepts aloud (Feynman technique)
  - Teach it to yourself as if presenting

Spaced Repetition Schedule if >1 day:
  Day 1: learn → review after 1hr
  Day 2: review after 24hrs
  Day 4: review after 2 days
  Day 7: final review""",
        "metadata": {"category": "studying", "type": "framework"},
    },
    {
        "id": "project_management_sprint",
        "content": """RAPID PROJECT EXECUTION FRAMEWORK
When you have hours, not days:

FIRST 10 MINUTES – Scope Lock:
  □ Write ONE sentence describing the final deliverable
  □ List minimum required components (MVP only)
  □ Delete everything not in MVP from scope

NEXT 20 MINUTES – Skeleton First:
  □ Create folder/file structure
  □ Write empty function stubs with docstrings
  □ Add placeholder data to verify the structure works

THEN – Fill In (timeboxed):
  □ Set 25-minute Pomodoro timers
  □ One function/section per Pomodoro
  □ Don't polish — get it working first

FINAL 30 MINUTES – Polish & Submit:
  □ Remove dead code and debug prints
  □ Write README with: what it does, how to run, known limitations
  □ Test the happy path end-to-end once
  □ Submit what you have — partial credit > no submission""",
        "metadata": {"category": "project_management", "type": "framework"},
    },
]


class RAGStore:
    """Singleton-style vector knowledge base for contextual document retrieval."""

    _instance: "RAGStore | None" = None

    def __init__(self) -> None:
        logger.info("Initializing RAG store – loading sentence-transformer model…")
        self._model = SentenceTransformer("sentence-transformers/all-MiniLM-L6-v2")

        persist_path = os.getenv("CHROMA_PERSIST_PATH", "/tmp/chroma_db")
        self._client = chromadb.PersistentClient(
            path=persist_path,
            settings=Settings(anonymized_telemetry=False),
        )
        self._collection = self._client.get_or_create_collection(
            name="nexus_knowledge",
            metadata={"hnsw:space": "cosine"},
        )
        self._seed_if_empty()
        logger.info("RAG store ready – %d documents indexed.", self._collection.count())

    # ------------------------------------------------------------------ #

    @classmethod
    def get_instance(cls) -> "RAGStore":
        if cls._instance is None:
            cls._instance = cls()
        return cls._instance

    # ------------------------------------------------------------------ #

    def _seed_if_empty(self) -> None:
        """Populate the collection with seed documents on first run."""
        if self._collection.count() >= len(SEED_DOCUMENTS):
            logger.info("Collection already seeded – skipping.")
            return

        logger.info("Seeding %d documents into ChromaDB…", len(SEED_DOCUMENTS))
        ids = [doc["id"] for doc in SEED_DOCUMENTS]
        contents = [doc["content"] for doc in SEED_DOCUMENTS]
        metadatas = [doc["metadata"] for doc in SEED_DOCUMENTS]

        embeddings = self._model.encode(contents, show_progress_bar=False).tolist()

        self._collection.upsert(
            ids=ids,
            embeddings=embeddings,
            documents=contents,
            metadatas=metadatas,
        )

    # ------------------------------------------------------------------ #

    def query(self, text: str, n: int = 2) -> List[str]:
        """Return the top-n most semantically similar documents.

        Uses cosine similarity:  similarity(A, B) = (A · B) / (|A| |B|)
        ChromaDB handles the HNSW index lookup internally.
        """
        if not text.strip():
            return []

        query_embedding = self._model.encode([text], show_progress_bar=False).tolist()[0]

        results = self._collection.query(
            query_embeddings=[query_embedding],
            n_results=min(n, self._collection.count()),
            include=["documents", "distances"],
        )

        documents = results.get("documents", [[]])[0]
        return documents  # type: ignore[return-value]

    # ------------------------------------------------------------------ #

    def add_documents(self, documents: List[dict]) -> int:
        """Add external documents to the store at runtime."""
        if not documents:
            return 0

        ids = [d["id"] for d in documents]
        contents = [d["content"] for d in documents]
        metadatas = [d.get("metadata", {}) for d in documents]
        embeddings = self._model.encode(contents, show_progress_bar=False).tolist()

        self._collection.upsert(
            ids=ids,
            embeddings=embeddings,
            documents=contents,
            metadatas=metadatas,
        )
        return len(documents)
