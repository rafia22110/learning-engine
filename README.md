# Learning Router — מנוע ניתוב למידה

An Open Agentic Web learning engine complying with the [`cognizant-ai-labs/agentic-web`](https://github.com/cognizant-ai-labs/agentic-web) specification and hosting a native **Model Context Protocol (MCP)** Streamable HTTP server (`/mcp`).

## Philosophy: Learn How to Learn (Zero Offloading)

Learning Router blocks AI answer-offloading and develops genuine curiosity:
- **Zero chat feed, zero conversational bubbles, zero Socratic hints, zero lecturing, and zero history.**
- Every input or checkmark (`✓`) click starts a **brand-new stateless session** (`store: false`).
- Internally, the **Silent-Reasoning Learning Agent** analyzes the curiosity behind the input, identifies underlying scientific/conceptual principles (thought materials), **completely discards both the opening question and the direct answer**, and outputs strictly:
  - **2 symmetric central concept cubes** (`conceptA` and `conceptB`), each with a checkmark (`✓`) button to launch a fresh session from that concept.
  - **3 age-adapted external learning channel cards flanking each cube**:
    1. `read` — Curated age-safe reading (kid-safe educational portals for Elementary, school-level sources for Middle/High School, deep references for Adult)
    2. `video` — Age-filtered educational YouTube search
    3. `practice` — Age-adapted hands-on channel (`Game` for Elementary, `Simulation` for Middle/High School, `Academic Research` for Adult)

## Languages

- **English (`en`, LTR)** is the primary default interface and agent language.
- **Hebrew (`he`, RTL)** is available via the header language switcher.
- **Optional extra agent output languages** (Spanish, French, German, Arabic, Portuguese, or any custom language) can be selected from the language switcher without adding heavy client-side i18n overhead.

## Open Agentic Web & MCP Specification Files

| File / Endpoint | Role |
| --- | --- |
| `/mcp` | Native stateless MCP JSON-RPC 2.0 Streamable HTTP server (`initialize`, `tools/list`, `tools/call` for `route_learning_concepts` and `list_curated_sources`). |
| `/agent-manifest.json` | Machine-readable site manifest declaring policies, MCP endpoint, BYOK providers, locales, and site actions. |
| `/.well-known/agent-manifest.json` | Decentralized `.well-known` discovery pointer. |
| `/site-actions.js` | Browser-native `website_*` action registry wired directly to `window.renderResearchBoard(payload)`. |
| `/networks/research_router.hocon` | HOCON agent network source enforcing the silent-reasoning anti-offloading directive. |
| `/networks/research_router.network.json` | Compiled resolved network JSON for browser agent runtimes. |

## Programmatic Board API (`window.renderResearchBoard`)

Any browser agent or `site-actions.js` tool call can update the board directly:

```js
window.renderResearchBoard({
  conceptA: {
    title: 'Surface Albedo & Radiation',
    tag: 'Physical / Environmental',
    channels: [
      { type: 'read', title: 'Read (Curated Article)', url: 'https://www.britannica.com/search?query=surface+albedo', desc: 'Albedo & solar absorption' },
      { type: 'video', title: 'Video (Educational Lesson)', url: 'https://www.youtube.com/results?search_query=surface+albedo+urban+heat+TED-Ed', desc: 'Dark pavement vs. natural surfaces' },
      { type: 'practice', title: 'Simulation (Interactive Lab)', url: 'https://phet.colorado.edu/en/simulations/energy-forms-and-changes', desc: 'Compare road vs. grass temperatures' }
    ]
  },
  conceptB: {
    title: 'Airflow & Ventilation',
    tag: 'Systemic / Urban Flow',
    channels: [
      { type: 'read', title: 'Read (Curated Article)', url: 'https://en.wikipedia.org/w/index.php?search=Urban+heat+island', desc: 'Wind corridors & urban heat island' },
      { type: 'video', title: 'Video (Educational Lesson)', url: 'https://www.youtube.com/results?search_query=urban+airflow+heat+island+lesson', desc: 'Air circulation between tall buildings' },
      { type: 'practice', title: 'Simulation (Interactive Lab)', url: 'https://earth.nullschool.net/', desc: 'Interactive global wind & heat map' }
    ]
  }
});
```

## Model Connection Options (`⚙ AI Model Settings`)

Click **⚙ AI Model Settings** in the top bar to connect directly from the browser (zero backend cost for static deployments):
1. **MCP (Model Context Protocol)** — Connect any Streamable HTTP MCP server (no API key required) or copy this app's `/mcp` URL into Claude, Cursor, or another MCP client.
2. **OpenRouter / Otari (BYOK)** — Paste a personal OpenAI-compatible API key stored solely in `localStorage`.
3. **Built-in Server Agent** — When deployed with Express (`server.ts`) and `GEMINI_API_KEY`, `/api/route-learning` and `/mcp` work out of the box.

## Development & Deployment

```bash
npm install
npm run dev       # Local Express + Vite dev server on port 3000
npm run build     # Production Vite bundle -> dist/
npm start         # Production Express server serving dist/, /api/*, and /mcp
```
