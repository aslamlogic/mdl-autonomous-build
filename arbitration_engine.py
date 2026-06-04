import os
import re
import asyncio
import httpx
from fastapi import FastAPI, HTTPException, BackgroundTasks
from pydantic import BaseModel

app = FastAPI(title="ASF Sovereign Kernel P0")

# Operational Boundaries via Settings
OPENROUTER_API_KEY = os.getenv("OPENROUTER_API_KEY")
OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions"
MAX_ITERATIONS = 3

class FaultPayload(BaseModel):
    run_id: str
    stderr_log: str

# Mocking internal service responses for standalone stability
async def check_budget_service() -> bool:
    """P11 Financial Budget Gate: Ensures wallet isn't exhausted."""
    # In practice, reads from budget_service.py
    return True

async def run_p6_evaluator(file_path: str, code: str) -> bool:
    """P6 Automated Adjudication Gate: Runs unit/lint assays."""
    # In practice, invokes evaluator.py natively
    if "syntax_error" in code:
        return False
    return True

async def execute_p8_git_push(run_id: str, file_path: str, verified_code: str):
    """P8 Production Release: Strictly pushes only passing code assets."""
    print(f"[P8] Committing and pushing verified fix for {file_path} under Run {run_id}")
    # In practice, triggers repo_service.py git loop natively

async def consult_mem0_memory(file_path: str) -> str:
    """Unified Memory Hook: Fetches permanent architectural facts."""
    # In practice, connects to Redis-backed Mem0 MCP service
    return "Fact: Database lookups must always utilize UUID strings, not integers."

# 20.1: Native Log Sharding Logic
def shard_fault_log(stderr_log: str) -> dict:
    """Parses raw stdout/stderr strings into isolated target file dictionaries."""
    shards = {}
    # Matches typical python tracebacks or linter outputs locating file paths
    pattern = r"(?:File\s\"([^\"]+\.py)\",\sline\s\d+|\b([\w\-/]+\.py)\b)"
    matches = re.findall(pattern, stderr_log)
    
    found_files = set(filter(None, [img for t in matches for img in t]))
    
    if not found_files:
        # Fallback if unparsable trace structure encountered
        shards["unknown_fallback.py"] = stderr_log
    else:
        for file in found_files:
            shards[file] = f"Contextual failure related to target workspace asset:\n{stderr_log}"
            
    return shards

# 20.3: Ephemeral Sub-Agent Generation Prompt
def build_sub_agent_payload(file_path: str, error_context: str, project_memory: str) -> dict:
    """Constructs a deterministic system instruction without framework wrappers."""
    return {
        "model": "anthropic/claude-3.5-sonnet",
        "temperature": 0.0,  # Zero variance allowed per SST v2.3
        "messages": [
            {
                "role": "system",
                "content": (
                    f"You are a stateless, single-purpose sub-agent optimized to repair {file_path}.\n"
                    f"Abide strictly by this permanent project-level memory context:\n{project_memory}\n"
                    "Output ONLY the complete, corrected raw Python code. Do not include markdown wraps or prose."
                )
            },
            {"role": "user", "content": f"Fix this failure trace:\n{error_context}"}
        ]
    }

async def process_sub_agent_task(client: httpx.AsyncClient, file_path: str, error_context: str) -> tuple:
    """Executes a parallel outbound REST call to OpenRouter stateless gateway."""
    project_memory = await consult_mem0_memory(file_path)
    payload = build_sub_agent_payload(file_path, error_context, project_memory)
    headers = {"Authorization": f"Bearer {OPENROUTER_API_KEY}", "Content-Type": "application/json"}
    
    try:
        response = await client.post(OPENROUTER_URL, json=payload, headers=headers, timeout=45.0)
        if response.status_code == 200:
            raw_code = response.json()['choices'][0]['message']['content']
            return file_path, raw_code.strip()
        return file_path, f"API_ERROR: Status {response.status_code}"
    except Exception as e:
        return file_path, f"NETWORK_EXC: {str(e)}"

# The Sovereign Orchestration Loop Handler
async def execute_swarm_orchestration(run_id: str, stderr_log: str):
    iteration = 1
    current_log = stderr_log
    
    while iteration <= MAX_ITERATIONS:
        print(f"[P7 Circuit Breaker] Starting Swarm Repair Loop Iteration {iteration}/{MAX_ITERATIONS}")
        
        # 20.2: Financial Pre-Call Check
        if not await check_budget_service():
            print("[P11 Circuit Breaker] STOPPED: Outbound API Token budget ceiling breached.")
            return

        # 20.1: Native Data Splitting
        sharded_problems = shard_fault_log(current_log)
        
        # 20.3: Concurrent Parallel OpenRouter Dispatching
        async with httpx.AsyncClient() as client:
            tasks = [
                process_sub_agent_task(client, file, context) 
                for file, context in sharded_problems.items()
            ]
            results = await asyncio.gather(*tasks)
        
        all_resolved = True
        failed_traces = []

        # 20.4: Adjudication processing per file asset
        for file_path, suggested_code in results:
            if "API_ERROR" in suggested_code or "NETWORK_EXC" in suggested_code:
                all_resolved = False
                failed_traces.append(f"Infrastructure connection dropped for {file_path}: {suggested_code}")
                continue
                
            # Run local code assays natively
            passed_validation = await run_p6_evaluator(file_path, suggested_code)
            
            if passed_validation:
                # 20.6: Hand off directly to programmatic Git release sequence
                await execute_p8_git_push(run_id, file_path, suggested_code)
            else:
                all_resolved = False
                failed_traces.append(f"Syntax validation assay rejected fix for {file_path}")

        if all_resolved:
            print(f"[P0 Kernel] Run {run_id} successfully resolved in {iteration} loops.")
            return
            
        # If execution fails validation, increment iteration metrics natively
        iteration += 1
        current_log = "\n".join(failed_traces)
        
    # 20.5: Hard Freeze Boundary Enforcement
    print(f"[P7 Circuit Breaker] CRITICAL FAILURE: Swarm reached max limit of {MAX_ITERATIONS} runs without resolution.")
    # Log machine-readable failure taxonomy here

@app.post("/api/v1/swarm")
async def handle_pipeline_fault(payload: FaultPayload, background_tasks: BackgroundTasks):
    """Stateless entry webhook called by n8n pass-through channel."""
    # Hand off execution loop instantly to background threads to guarantee responsive HTTP returns
    background_tasks.add_task(execute_swarm_orchestration, payload.run_id, payload.stderr_log)
    return {"status": "queued", "message": "Sovereign swarm execution process initialized natively."}
