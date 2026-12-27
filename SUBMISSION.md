# Learning Router (`learning-engine`) — Competition Submission

> **Learn How to Learn (Zero Cognitive Offloading)** — An Open Agentic Web curiosity engine powered by a **Single-Topic Ripples Architecture**, **Literal Scissors Firewall**, **Google A2UI v1.0**, and **MCP**.

- **Repository:** `https://github.com/rafia22110/learning-engine`
- **License:** Apache License 2.0 ([LICENSE](./LICENSE))
- **Demo Video:** _[Add demo video link here]_

---

## 1. The Problem

Modern AI tutors and chatbots encourage **cognitive offloading**: learners ask a question, receive a direct answer (or a chatty Socratic lecture), and bypass the mental effort of genuine discovery. Even "Socratic bots" trap users in conversational feeds that leak hints and retain session dependency.

## 2. Our Solution

**Learning Router** eliminates chat feeds, conversational history, hints, and direct answers completely. Every query or concept selection triggers a **brand-new stateless session** that outputs strictly:

- **2 orthogonal central concept cubes** (`conceptA` and `conceptB`), rendered via **Google A2UI v1.0** (`@a2ui/react` + `@a2ui/web_core`) using a strict 3-component statement-only catalog.
- **3 age-adapted external learning channels per cube** (6 paths total):
  1. **`read`** — Curated, age-safe reading (kid-safe educational portals for Elementary, school-level sources for Middle/High School, deep references for Adult).
  2. **`video`** — Age-filtered educational YouTube queries with negative-keyword safety filters.
  3. **`practice`** — Hands-on channel (`Game` for Elementary, `Simulation` via PhET/GeoGebra/Desmos for Teens, `Academic Research` via Google Scholar for Adults).

Clicking the checkmark (`✓`) on either cube wipes the session and expands curiosity outward by **one concentric ripple**.

---

## 3. Core Architecture: Single-Topic Ripples & Deterministic Harness

```
User Input (Question or Concept Cube)
   │
   ▼
[Step 1] Plain Stateless Model Call (zero history, random nonce, cache: no-store)
   │
   ▼
[Step 2] Hard JS Scissors Firewall + Single-Topic Ripple Filter
   │     • Physically slices off Top 25% (question) & Bottom 35% (direct answer)
   │     • Strips user input words (including Hebrew single-letter prefixes)
   │     • Distills ONE single underlying conceptual topic (`rippleTopic`)
   │
   ▼
[Step 3] Two Isolated Sub-Agents on the SAME Single Topic
   │     • Sub-Agent A sees ONLY `rippleTopic` → picks facet A
   │     • Sub-Agent B sees ONLY `rippleTopic` + negative guard (`!= titleA`) → picks facet B
   │     • Neither sees the original question, final answer, or prior sessions
   │
   ▼
[Step 4] Deterministic Verification Harness (`sanitizeBoardPayload` + `curatedSources.ts`)
   │     • 100% 404-Proof URL Lock: all links built deterministically via vetted search endpoints
   │     • Anti-Socratic Lock: strips `?` / `؟` and leading question phrases
   │     • Anti-Duplicate Guard: guarantees Concept A and Concept B never collide
   │     • Strict A2UI v1.0 schema & UAX #31 compliant component IDs
   │
   ▼
Stateless Board Render (2 Cubes × 3 Age-Adapted Channels) → Session Wiped
```

### Why "Single-Topic Ripples"?
Instead of splitting into two distant topics (excessive scatter) or starving sub-agents on a single broken sentence (repetitive dead-ends), extracting **one coherent underlying topic** and letting two isolated sub-agents independently decompose it produces smooth, concentric curiosity ripples across deep multi-step exploration (rounds 1 → 5+).

---

## 4. Open Standards, Privacy & Multi-User Isolation (BYOK)

- **Strict Per-User Isolation (Zero Shared Keys):**
  - Every visitor gets a completely clean, isolated session.
  - API credentials (Perplexity Orchestrator, OpenRouter, Otari, or custom MCP endpoint) are stored **exclusively in each user's own browser `localStorage`** (`research_router_agentic_settings_v1`) and sent directly from their browser to their chosen provider.
  - **Zero server key custody** and **zero hardcoded secrets** in the repository.
- **Open Agentic Web (`cognizant-ai-labs/agentic-web`) Conformance:**
  - `/agent-manifest.json` & `/.well-known/agent-manifest.json`
  - `/site-actions.js` wired to `window.renderResearchBoard(payload)`
  - `/networks/research_router.hocon` & `/networks/research_router.network.json`
- **Native MCP Streamable HTTP Server (`/mcp`):**
  - JSON-RPC 2.0 (`MCP-Protocol-Version: 2025-03-26`) exposing `route_learning_concepts` and `list_curated_sources`.
- **Google A2UI v1.0 (`@a2ui/react` + `@a2ui/web_core`):**
  - Strict 3-component catalog enforcing zero chat bubbles and statement-only concept cubes.
- **Bilingual & Voice-Enabled:**
  - Full **English (LTR)** and **Hebrew (RTL)** UI + voice input + optional extra agent output languages.
- **Optional Python AG2 Multi-Agent Backend (`agent-ag2/`):**
  - Standalone AG2 1.4+ pipeline and MCP server with per-request BYOK headers.

---

## 5. Quick Start for Judges

### Option A — Browser BYOK (Zero Backend Setup)
```bash
git clone https://github.com/rafia22110/learning-engine.git
cd learning-engine
npm install
npm run dev
```
1. Open `http://localhost:3000`.
2. Click **⚙ AI Model Settings** in the top bar.
3. Select **Perplexity Orchestrator**, **OpenRouter**, **Otari**, or **MCP**, paste your own API key (stored locally in your browser only), and save.
4. Select an age profile (**Elementary** / **Teen** / **Adult**), enter any curiosity question, and click `✓` on either cube to explore outward in ripples.

### Option B — Production Build
```bash
npm run lint    # TypeScript check (tsc --noEmit)
npm run build   # Production bundle -> dist/
npm start       # Express server serving dist/, /api/*, and /mcp
```

---

## 6. License

Distributed under the **Apache License 2.0**. See [LICENSE](./LICENSE) for full terms.
