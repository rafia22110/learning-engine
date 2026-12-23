# Learning Router — AG2 Multi-Agent Engine & Open Agentic Web Package

Built in `research-router-agent/agent/` **without modifying** `rafia22110/learning-engine.git`.

## What's Inside

1. **AG2 4-Agent Python Engine (`pipeline.py`, `prompts.py`, `schemas.py`, `curated_sources.py`)**
   - `SolverAgent` — private reasoning, competing hypotheses, spoiled terms (discarded before output)
   - `DecomposerAgent` — Socratic stripper breaking conclusions into 6–8 neutral foundational concepts
   - `SelectorAgent` — picks strictly 2 distinct orthogonal concepts (`conceptA`, `conceptB`)
   - `RouterAndGuardAgent` — anti-leak critic + deterministic code guard (max 2 bounded retries), strips `?` / `؟`, enforces curated age-safe URLs
   - **Dynamic per-request BYOK** (`ClientLLMConfig`): supports Otari (auto US/EU routing for `otk_v1_eu_` + `/api/v1` normalization + explicit `max_tokens=4096`), OpenRouter, OpenAI, Anthropic, Gemini, Ollama, and custom OpenAI-compatible routers. Zero server key custody; zero caching (`cache_seed: None`).

2. **MCP Streamable HTTP Server (`server.py`)**
   - Endpoint: `POST /mcp` (JSON-RPC 2.0, `MCP-Protocol-Version: 2025-03-26`), `GET /mcp`, `GET /health`, `POST /api/route-learning`
   - Tools matching `learning-engine`: `route_learning_concepts`, `list_curated_sources`
   - Client supplies LLM credentials per request via headers: `Authorization: Bearer <key>`, `X-LLM-Provider`, `X-LLM-Base-Url`, `X-LLM-Model`, `X-LLM-Max-Tokens`.

3. **Open Agentic Web MVP 0.3 Conforming Artifacts**
   - `research_router_multiagent.hocon` — 4-agent portable Neuro SAN HOCON graph
   - `research_router_multiagent.network.json` — resolved Neuro SAN `tools[]` JSON
   - `agent-manifest.json` — conforming manifest (`networks[]`, `front_man`, `hocon`, `llm_router`, `peer_policy`, `mcp`, `actions`)

## Quick Start (Python AG2 Server)

```bash
cd agent
pip install -r requirements.txt
cp .env.example .env   # keep keys EMPTY in production (BYOK mode)
python server.py       # starts on http://0.0.0.0:8085
```

## Competition Conformance Reminder

Under `cognizant-ai-labs/agentic-web` MVP Profile 0.3, a browser visitor's API key must **only** be sent to their chosen LLM router (or a same-origin BYOK forwarding proxy hosted on the site's origin).
- Use `research_router_multiagent.network.json` + `agent-manifest.json` inside `learning-engine` so the browser runtime executes the 4-agent graph directly against the visitor's BYOK router.
- Use `server.py` (`/mcp`) as a same-origin BYOK endpoint or for MCP clients.
- Validate any deployed site with: `node conformance/check_site.mjs https://your-site.example/`
