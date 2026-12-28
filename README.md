# Learning Router | מנוע ניתוב למידה

[Open the board](https://learning-engine-beta.vercel.app/) · [See a recorded example](public/learn.html) · [מדריך בעברית](public/learn-he.html)

Learning Router is a bilingual learning board for students and teachers. Each submitted question leads to two concepts. Each concept offers reading, video and practice options adapted to the selected age group. The learner decides what connects them.

## Try the recorded example

1. Open the [English guide](https://learning-engine-beta.vercel.app/learn.html) or [Hebrew guide](https://learning-engine-beta.vercel.app/learn-he.html) to watch the edited screen recording without a model key. For local testing, use the same paths on your development server.
2. To run a live question, open **AI Model Settings** and configure a connection as described below.
3. Select Middle / High School. Enter “The more of me there is, the less you see. What am I?” and press **Route** (פרק).
4. In the recording, the board offers **The Purkinje Effect** and **Rhodopsin Bleaching**. Open a channel to preview its destination. Model output and external results vary.
5. Select ✓ to include a concept in the next request. Select it again to clear it. Route accepts a question alone, a selected concept alone, or both. It sends a fresh request without replaying a chat transcript.

## Design and limits

Rafael, a teacher, tested a chatbot with a train-and-car problem. Even after he interrupted the calculation, the bot suggested the next steps. This prototype leaves that decision to the learner. The interface aims to withhold solutions and leading prompts. A generated label may still suggest an answer. Review external materials before class.

The browser model path filters initial text, derives a topic, and asks for two facets separately. The board normalizes labels and prepares learning channels. See [routing](src/lib/agenticRouter.ts), [source selection](src/lib/curatedSources.ts) and [board controls](src/App.tsx). The published network describes a four-role design. The execution path depends on the connection and host.

## Languages

- **English (`en`, LTR)** is the primary default interface and agent language.
- **Hebrew (`he`, RTL)** is available via the header language switcher.
- **Optional extra agent output languages** (Spanish, French, German, Arabic, Portuguese, or any custom language) can be selected from the language switcher without adding heavy client-side i18n overhead.

## Open Agentic Web & MCP Specification Files

| File / Endpoint | Role |
| --- | --- |
| `/mcp` | When running the Express host, stateless MCP JSON-RPC 2.0 Streamable HTTP server (`initialize`, `tools/list`, `tools/call` for `route_learning_concepts` and `list_curated_sources`). |
| `/agent-manifest.json` | Machine-readable site manifest declaring policies, MCP endpoint, BYOK providers, locales, and site actions. |
| `/.well-known/agent-manifest.json` | Decentralized `.well-known` discovery pointer. |
| `/site-actions.js` | Browser-native `website_*` action registry wired directly to `window.renderResearchBoard(payload)`. |
| `/networks/research_router.hocon` | HOCON agent network source enforcing the silent-reasoning anti-offloading directive. |
| `/research_router_multiagent.network.json` | Network JSON referenced by the public manifest. |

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

## Model connection options

- **Static hosting** serves the board, guides, network files and browser actions. Use your own Otari, OpenRouter or Perplexity credentials, or a compatible remote MCP endpoint that allows browser requests. The static bundle does not provide a public MCP server.
- **Express** provides POST /api/route-learning and /mcp. Configure a server-side GEMINI_API_KEY for server model calls. The client attempts the local route on localhost before direct provider fallback. Verify which server handles it.
- **Optional Python service** lives in [agent-ag2](agent-ag2/). Check its [pipeline](agent-ag2/pipeline.py) and [server](agent-ag2/server.py) for the actual implementation. A separate package description does not establish which service a deployment runs.

Saved model settings can include API keys and MCP credentials in localStorage. A request goes to the selected provider or configured backend. Check its retention terms. Use trusted endpoints and clear credentials on shared devices. Never commit keys or put them in links.

## Development & Deployment

```bash
npm install
npm run dev       # Local Express + Vite dev server on port 3000
npm run build     # Production Vite bundle -> dist/
npm start         # Production Express server serving dist/, /api/*, and /mcp
```

## Product guide maintenance

Read [AGENTS.md](AGENTS.md) for the publishing checklist. The two static guides, stylesheet, recorded demo, poster, robots file and sitemap live under public/. Review the production origin in those files and index.html if the domain changes.
