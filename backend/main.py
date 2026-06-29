"""
NexusAgent FastAPI Application

Endpoints:
  GET  /health      – Cloud Run liveness probe
  POST /run-agent   – Execute the full LangGraph pipeline
  POST /seed-rag    – Add custom documents to the RAG vector store
  GET  /graph-info  – Return graph topology metadata
"""

import logging
import os
import time
from typing import Any, Dict, List, Optional

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

load_dotenv()

# Configure logging before importing graph (it logs on module load)
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s  %(levelname)-8s  %(name)s  %(message)s",
)
logger = logging.getLogger("nexus_agent.api")

# ── Import after dotenv so GEMINI_API_KEY is available ──────────────────────
from backend.graph.graph import get_graph  # noqa: E402
from backend.graph.state import AgentState  # noqa: E402
from backend.rag.store import RAGStore  # noqa: E402

# --------------------------------------------------------------------------- #
# FastAPI app                                                                   #
# --------------------------------------------------------------------------- #
app = FastAPI(
    title="NexusAgent API",
    description=(
        "Autonomous task-execution companion powered by LangGraph + Gemini 2.5 Flash. "
        "Transforms chaotic user input into actionable 10-minute activation payloads."
    ),
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# --------------------------------------------------------------------------- #
# Pydantic request / response models                                            #
# --------------------------------------------------------------------------- #
class AgentRequest(BaseModel):
    chaos_input: str = Field(
        ...,
        min_length=10,
        max_length=8000,
        description="Raw unformatted user input – voice transcript, brain dump, or notes.",
        examples=[
            "oh god its 11pm i have ml project due at 8am tomorrow havent started the model yet "
            "also need to submit the essay for history class by noon and my manager wants the API "
            "endpoint working before standup at 10"
        ],
    )


class TaskItem(BaseModel):
    title: str
    deadline: str
    urgency_score: int
    dependencies: List[str]
    context: str
    raw_fragment: str


class ActionPlan(BaseModel):
    micro_step: str
    structural_asset: str
    full_plan: str
    iteration: int
    task_title: str
    task_deadline: str


class AgentResponse(BaseModel):
    success: bool
    elapsed_seconds: float
    extracted_tasks: List[Dict[str, Any]]
    current_focus_task: Dict[str, Any]
    retrieved_context: str
    action_plan: Dict[str, Any]
    verification_passed: bool
    iterations: int
    error: Optional[str] = None


class SeedRequest(BaseModel):
    documents: List[Dict[str, Any]] = Field(
        ...,
        description="List of documents with 'id', 'content', and optional 'metadata' fields.",
    )


class SeedResponse(BaseModel):
    added: int
    message: str


# --------------------------------------------------------------------------- #
# Routes                                                                        #
# --------------------------------------------------------------------------- #
@app.get("/health", tags=["Infrastructure"])
def health_check() -> Dict[str, str]:
    """Cloud Run liveness probe – always returns 200 OK."""
    return {"status": "ok", "service": "nexus-agent"}


@app.get("/graph-info", tags=["Infrastructure"])
def graph_info() -> Dict[str, Any]:
    """Return static metadata about the compiled LangGraph topology."""
    return {
        "nodes": ["ingest_parser", "context_rag_pull", "action_planner", "verification_loop"],
        "max_iterations": 3,
        "model": "gemini-2.5-flash",
        "embedding_model": "sentence-transformers/all-MiniLM-L6-v2",
        "vector_store": "ChromaDB (cosine similarity)",
    }


@app.post("/run-agent", response_model=AgentResponse, tags=["Agent"])
def run_agent(request: AgentRequest) -> AgentResponse:
    """
    Execute the full NexusAgent pipeline.

    Processes chaotic user input through 4 LangGraph nodes:
    1. Ingest & parse (Gemini structured output)
    2. RAG context pull (ChromaDB semantic search)
    3. Action planning (Gemini + thinking budget)
    4. Verification loop (passive-language heuristics)

    Returns a complete activation payload with extracted tasks,
    retrieved context, and a concrete 10-minute execution plan.
    """
    logger.info("POST /run-agent – input length=%d chars", len(request.chaos_input))
    start = time.perf_counter()

    # Initialise a clean state
    initial_state: AgentState = {
        "chaos_input": request.chaos_input,
        "extracted_tasks": [],
        "current_focus_task": {},
        "retrieved_context": "",
        "action_plan": {},
        "verification_passed": False,
        "iterations": 0,
    }

    try:
        final_state: AgentState = get_graph().invoke(initial_state)
    except Exception as exc:
        logger.exception("Graph execution failed: %s", exc)
        raise HTTPException(status_code=500, detail=f"Agent execution error: {exc}") from exc

    elapsed = round(time.perf_counter() - start, 2)
    logger.info(
        "POST /run-agent – completed in %.2fs, verification=%s, iterations=%d",
        elapsed,
        final_state.get("verification_passed"),
        final_state.get("iterations"),
    )

    return AgentResponse(
        success=True,
        elapsed_seconds=elapsed,
        extracted_tasks=final_state.get("extracted_tasks", []),
        current_focus_task=final_state.get("current_focus_task", {}),
        retrieved_context=final_state.get("retrieved_context", ""),
        action_plan=final_state.get("action_plan", {}),
        verification_passed=final_state.get("verification_passed", False),
        iterations=final_state.get("iterations", 0),
    )


@app.post("/seed-rag", response_model=SeedResponse, tags=["Knowledge Base"])
def seed_rag(request: SeedRequest) -> SeedResponse:
    """
    Add custom documents to the RAG vector store at runtime.

    Each document must have an 'id' (str) and 'content' (str) field.
    Optional 'metadata' dict is stored alongside for filtering.
    """
    try:
        store = RAGStore.get_instance()
        count = store.add_documents(request.documents)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc

    return SeedResponse(
        added=count,
        message=f"Successfully indexed {count} document(s) into the knowledge base.",
    )
