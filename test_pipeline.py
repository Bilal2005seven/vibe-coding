"""
Direct pipeline test — no HTTP server needed.
Runs the full LangGraph agent inline and prints results.
"""
import os
import sys

# Ensure .env is loaded
from dotenv import load_dotenv
load_dotenv()

api_key = os.environ.get("GEMINI_API_KEY", "")
if not api_key:
    print("ERROR: GEMINI_API_KEY not set")
    sys.exit(1)
print(f"API key loaded: {api_key[:8]}...")

print("\n[1] Importing graph modules...")
from backend.graph.state import AgentState
from backend.graph.graph import get_graph
print("    imports OK")

print("\n[2] Building graph...")
graph = get_graph()
print("    graph compiled OK:", list(graph.nodes.keys()))

print("\n[3] Running agent pipeline...")
initial_state: AgentState = {
    "chaos_input": (
        "oh god its 11pm i have a machine learning project due at 8am tomorrow "
        "havent started the model yet also need to submit history essay by noon"
    ),
    "extracted_tasks": [],
    "current_focus_task": {},
    "retrieved_context": "",
    "action_plan": {},
    "verification_passed": False,
    "iterations": 0,
}

import time
t0 = time.time()
result = graph.invoke(initial_state)
elapsed = round(time.time() - t0, 2)

print(f"\n=== RESULTS (completed in {elapsed}s) ===")
print(f"Tasks extracted   : {len(result.get('extracted_tasks', []))}")
for t in result.get("extracted_tasks", []):
    print(f"  - {t.get('title')} [urgency={t.get('urgency_score')}] deadline={t.get('deadline')}")
print(f"Focus task        : {result.get('current_focus_task', {}).get('title')}")
print(f"Verification pass : {result.get('verification_passed')}")
print(f"Iterations        : {result.get('iterations')}")
micro = result.get("action_plan", {}).get("micro_step", "")[:300]
print(f"Micro-step        : {micro}")
print(f"\nRAG context length : {len(result.get('retrieved_context', ''))} chars")
print(f"Full plan length   : {len(result.get('action_plan', {}).get('full_plan', ''))} chars")
print("\nPIPELINE TEST PASSED")
