"""
LangGraph Node Functions – NexusAgent State Machine

Node execution order:
  1. ingest_parser       → structured task extraction via Gemini JSON output
  2. context_rag_pull    → semantic document retrieval via ChromaDB + MiniLM
  3. action_planner      → 10-minute activation payload via Gemini + thinking
  4. verification_loop   → heuristic quality gate with passive-language detection

All nodes accept AgentState and return a partial update dict (LangGraph merges).
"""

import json
import logging
import os
import re
from typing import Any, Dict

from google import genai
from google.genai.types import GenerateContentConfig, ThinkingConfig

from backend.graph.state import AgentState
from backend.rag.store import RAGStore

logger = logging.getLogger(__name__)

# --------------------------------------------------------------------------- #
# Gemini client initialisation                                                  #
# --------------------------------------------------------------------------- #
GEMINI_MODEL = "gemini-2.5-flash"
_client: genai.Client | None = None


def _get_client() -> genai.Client:
    global _client
    if _client is None:
        api_key = os.environ.get("GEMINI_API_KEY", "")
        if not api_key:
            raise EnvironmentError("GEMINI_API_KEY environment variable is not set.")
        _client = genai.Client(api_key=api_key)
    return _client


# --------------------------------------------------------------------------- #
# Node 1 – Ingest Parser                                                        #
# --------------------------------------------------------------------------- #
_INGEST_SYSTEM_PROMPT = """\
You are an expert productivity analyst. Examine the provided unstructured block of user thoughts.
Isolate every implied or explicit action item, assignment, or deadline.
For each item, cleanly isolate the project title, target timeline bounds, and structural context dependencies.
Do not alter or summarize technical terms.

Respond ONLY with valid JSON in this exact schema:
{
  "tasks": [
    {
      "title": "string – concise task name",
      "deadline": "string – extracted or inferred time (e.g. '3 hours', 'tomorrow 9am', 'end of week')",
      "urgency_score": <integer 1-10, 10 = most urgent>,
      "dependencies": ["list of other task titles this depends on"],
      "context": "string – domain / subject area (e.g. 'machine learning', 'essay writing', 'API development')",
      "raw_fragment": "string – the original user text fragment this was extracted from"
    }
  ]
}
"""


def ingest_parser(state: AgentState) -> Dict[str, Any]:
    """Node 1: Parse chaotic user input into a structured task list."""
    logger.info("[Node 1] ingest_parser – parsing chaos input…")

    client = _get_client()
    chaos_input = state["chaos_input"]

    prompt = f"Parse the following chaotic user input into structured tasks:\n\n{chaos_input}"

    response = client.models.generate_content(
        model=GEMINI_MODEL,
        contents=prompt,
        config=GenerateContentConfig(
            system_instruction=_INGEST_SYSTEM_PROMPT,
            response_mime_type="application/json",
            temperature=0.2,
        ),
    )

    try:
        data = json.loads(response.text)
        tasks: list = data.get("tasks", [])
    except (json.JSONDecodeError, AttributeError) as exc:
        logger.warning("Failed to parse structured JSON from Node 1: %s", exc)
        tasks = [
            {
                "title": "Parsed Task",
                "deadline": "as soon as possible",
                "urgency_score": 8,
                "dependencies": [],
                "context": "general",
                "raw_fragment": chaos_input[:200],
            }
        ]

    # Select the highest-urgency task as the current focus
    if tasks:
        focus_task = max(tasks, key=lambda t: t.get("urgency_score", 0))
    else:
        focus_task = {}

    logger.info(
        "[Node 1] Extracted %d task(s). Focus: '%s'",
        len(tasks),
        focus_task.get("title", "–"),
    )

    return {
        "extracted_tasks": tasks,
        "current_focus_task": focus_task,
    }


# --------------------------------------------------------------------------- #
# Node 2 – Context RAG Pull                                                     #
# --------------------------------------------------------------------------- #
def context_rag_pull(state: AgentState) -> Dict[str, Any]:
    """Node 2: Semantic vector lookup in ChromaDB using MiniLM-L6-v2 embeddings."""
    logger.info("[Node 2] context_rag_pull – fetching relevant context…")

    task = state.get("current_focus_task", {})
    query_text = f"{task.get('title', '')} {task.get('context', '')}".strip()

    if not query_text:
        return {"retrieved_context": "No relevant context found."}

    rag_store = RAGStore.get_instance()
    docs = rag_store.query(query_text, n=2)

    retrieved_context = "\n\n---\n\n".join(docs) if docs else "No relevant context found."

    logger.info("[Node 2] Retrieved %d context document(s).", len(docs))
    return {"retrieved_context": retrieved_context}


# --------------------------------------------------------------------------- #
# Node 3 – Action Planner                                                       #
# --------------------------------------------------------------------------- #
_PLANNER_SYSTEM_PROMPT = """\
You are NexusAgent – an elite execution-oriented productivity coach.
Your ONLY purpose is to eliminate the psychological activation barrier that stops people from starting tasks.

CRITICAL RULES:
- Every single step must be CONCRETE, SPECIFIC, and IMMEDIATELY ACTIONABLE.
- Begin the plan with a 10-MINUTE MICRO-STEP: the absolute lowest-barrier action to start RIGHT NOW.
  This must be so specific it's impossible to procrastinate on. (e.g. "Open VS Code → press Ctrl+` → type: mkdir project")
- Include a STRUCTURAL ASSET: a ready-to-use code scaffold, template, or boilerplate the user can paste immediately.
- Use active imperative verbs: Open, Run, Paste, Type, Click, Create, Copy, Execute.
- NEVER use: "remember to", "don't forget", "you should consider", "you might want to", "think about", "later complete".
- Format clearly with numbered steps and markdown code blocks where applicable.
"""

_PLANNER_STRICT_ADDENDUM = """\

⚠️ STRICT MODE ENGAGED (Re-plan detected):
Previous output failed quality verification. The plan MUST:
1. Start with an EXACT command the user can copy-paste RIGHT NOW (no vague descriptions).
2. Contain at least one markdown code block (``` ... ```) with working starter code or template.
3. Contain ZERO instances of passive suggestion language.
This is non-negotiable. Failure is not an option.
"""


def action_planner(state: AgentState) -> Dict[str, Any]:
    """Node 3: Generate personalized 10-minute activation plan with Gemini thinking."""
    iteration = state.get("iterations", 0)
    logger.info("[Node 3] action_planner – generating plan (iteration %d)…", iteration)

    client = _get_client()
    task = state.get("current_focus_task", {})
    context = state.get("retrieved_context", "")

    # On retry iterations, inject strict mode prompt
    system_prompt = _PLANNER_SYSTEM_PROMPT
    if iteration > 0:
        system_prompt += _PLANNER_STRICT_ADDENDUM

    user_prompt = f"""
TASK TO ACTIVATE:
- Title: {task.get('title', 'Unknown Task')}
- Deadline: {task.get('deadline', 'ASAP')}
- Urgency: {task.get('urgency_score', 8)}/10
- Domain: {task.get('context', 'general')}
- Dependencies: {', '.join(task.get('dependencies', [])) or 'None'}

RETRIEVED REFERENCE CONTEXT:
{context}

Generate the NexusAgent Activation Payload for this task.
Structure your response as:

## ⚡ 10-Minute Micro-Step
[The single, specific, impossibly-easy first action]

## 🗂️ Structural Asset
[Ready-to-paste code block, template, or boilerplate]

## 📋 Execution Breakdown
[Numbered step-by-step plan with timeboxes]

## 🎯 30-Minute Checkpoint
[What the user should have completed after 30 minutes]
"""

    response = client.models.generate_content(
        model=GEMINI_MODEL,
        contents=user_prompt,
        config=GenerateContentConfig(
            system_instruction=system_prompt,
            thinking_config=ThinkingConfig(thinking_budget=8192),
            temperature=0.7,
        ),
    )

    plan_text = response.text or ""

    # Extract micro-step section
    micro_step_match = re.search(
        r"##\s*⚡\s*10-Minute Micro-Step\s*\n+(.*?)(?=\n##|\Z)",
        plan_text,
        re.DOTALL | re.IGNORECASE,
    )
    micro_step = micro_step_match.group(1).strip() if micro_step_match else plan_text[:300]

    # Extract first code block as structural asset
    code_block_match = re.search(r"```[\w]*\n(.*?)```", plan_text, re.DOTALL)
    structural_asset = code_block_match.group(0) if code_block_match else ""

    action_plan: Dict[str, Any] = {
        "micro_step": micro_step,
        "structural_asset": structural_asset,
        "full_plan": plan_text,
        "iteration": iteration,
        "task_title": task.get("title", ""),
        "task_deadline": task.get("deadline", ""),
    }

    logger.info("[Node 3] Action plan generated (%d chars).", len(plan_text))
    return {"action_plan": action_plan}


# --------------------------------------------------------------------------- #
# Node 4 – Verification Loop                                                    #
# --------------------------------------------------------------------------- #

# Patterns that indicate passive, non-actionable language
_PASSIVE_PATTERNS = [
    r"\bremember\s+to\b",
    r"\bdon['']t\s+forget\b",
    r"\byou\s+should\b",
    r"\byou\s+might\s+want\b",
    r"\bconsider\s+(doing|using|trying|looking)\b",
    r"\bcould\s+try\b",
    r"\bthink\s+about\b",
    r"\blater\b.{0,30}\bcomplete\b",
    r"\btry\s+to\b",
    r"\bit\s+would\s+be\s+good\b",
    r"\bwhen\s+you\s+get\s+a\s+chance\b",
]

# Patterns that confirm concrete, executable output
_CONCRETE_PATTERNS = [
    r"```",                        # has a code block
    r"\bstep\s+1\b",               # has numbered steps
    r"\b(open|run|execute|paste|type|click|create|mkdir|pip install|cd|touch)\b",
    r"\d+\s*minute",               # has time boxes
    r"copy.{0,20}paste",           # copy-paste instructions
]


def verification_loop(state: AgentState) -> Dict[str, Any]:
    """Node 4: Heuristic quality gate – detects passive language and lacks concrete steps."""
    logger.info("[Node 4] verification_loop – checking plan quality…")

    plan_text = state.get("action_plan", {}).get("full_plan", "")

    # Check for passive language (negative indicator)
    passive_hit = next(
        (p for p in _PASSIVE_PATTERNS if re.search(p, plan_text, re.IGNORECASE)),
        None,
    )

    # Check for concrete actionable content (positive indicators)
    concrete_hits = sum(
        1
        for p in _CONCRETE_PATTERNS
        if re.search(p, plan_text, re.IGNORECASE)
    )

    passed = (passive_hit is None) and (concrete_hits >= 2)
    new_iterations = state.get("iterations", 0) + 1

    if passed:
        logger.info("[Node 4] ✅ Verification PASSED (concrete_hits=%d).", concrete_hits)
    else:
        logger.warning(
            "[Node 4] ❌ Verification FAILED – passive='%s', concrete_hits=%d, iter=%d.",
            passive_hit,
            concrete_hits,
            new_iterations,
        )

    return {
        "verification_passed": passed,
        "iterations": new_iterations,
    }
