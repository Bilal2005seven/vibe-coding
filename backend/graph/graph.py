"""
NexusAgent StateGraph – Compiled LangGraph execution engine.

Topology:
  ingest_parser → context_rag_pull → action_planner → verification_loop
                                             ↑                   │
                                             └── (failed & <3) ──┘
                                                                  │
                                                      (passed | ≥3) → END
"""

import logging

from langgraph.graph import END, StateGraph

from backend.graph.nodes import (
    action_planner,
    context_rag_pull,
    ingest_parser,
    verification_loop,
)
from backend.graph.state import AgentState

logger = logging.getLogger(__name__)

MAX_ITERATIONS = 3


def _route_after_verification(state: AgentState) -> str:
    """Conditional edge: re-route to action_planner or exit graph."""
    if state.get("verification_passed", False):
        logger.info("Routing → END (verification passed).")
        return END  # type: ignore[return-value]

    if state.get("iterations", 0) >= MAX_ITERATIONS:
        logger.warning(
            "Routing → END (max iterations=%d reached without passing).", MAX_ITERATIONS
        )
        return END  # type: ignore[return-value]

    logger.info("Routing → action_planner (retry iteration %d).", state.get("iterations", 0))
    return "action_planner"


_nexus_graph = None


def build_graph() -> "CompiledGraph":  # type: ignore[name-defined]
    """Construct and compile the NexusAgent state machine."""
    graph = StateGraph(AgentState)

    # Register nodes
    graph.add_node("ingest_parser", ingest_parser)
    graph.add_node("context_rag_pull", context_rag_pull)
    graph.add_node("action_planner", action_planner)
    graph.add_node("verification_loop", verification_loop)

    # Linear edges
    graph.set_entry_point("ingest_parser")
    graph.add_edge("ingest_parser", "context_rag_pull")
    graph.add_edge("context_rag_pull", "action_planner")
    graph.add_edge("action_planner", "verification_loop")

    # Conditional self-correction edge
    graph.add_conditional_edges(
        "verification_loop",
        _route_after_verification,
        {
            "action_planner": "action_planner",
            END: END,
        },
    )

    compiled = graph.compile()
    logger.info("NexusAgent graph compiled successfully.")
    return compiled


def get_graph() -> "CompiledGraph":  # type: ignore[name-defined]
    """Lazily build and return the singleton graph (avoids blocking uvicorn startup)."""
    global _nexus_graph
    if _nexus_graph is None:
        logger.info("Building NexusAgent graph on first use...")
        _nexus_graph = build_graph()
    return _nexus_graph


# Keep nexus_graph as a convenience alias for backward compatibility
nexus_graph = get_graph
