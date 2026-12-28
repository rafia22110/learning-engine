# Learning Router | Competition project notes

[Repository](https://github.com/rafia22110/learning-engine) · [Board](https://learning-engine-beta.vercel.app/) · [Product guide](https://learning-engine-beta.vercel.app/learn.html) · [License](LICENSE)

## Why I built it

As a teacher, I wanted students to decide what to investigate next. In one trial with a train and a car, the assistant started calculating and then suggested how to approach the problem. I built Learning Router to give the learner that choice.

## What to test

Open /learn.html or /learn-he.html for a short, edited screen recording. For a live run, configure a model or compatible MCP endpoint under **AI Model Settings**. Select an age profile, enter a question and press **Route**.

- Compare the two concepts and inspect the reading, video and practice options on each side.
- Select ✓ under one concept. Selection alone should not send a request. Press Route to explore that concept, or add your own question before submitting.
- Try clearing the selection and asking a completely different question. Previous chat turns should not be sent.
- Switch between English and Hebrew. Voice input depends on browser support.

## How the browser and agents interact

The board uses Google A2UI components. In the direct provider path, the client extracts a topic from filtered model output, requests two perspectives and normalizes the resulting concepts and resources. Filters reduce direct answers and repetition but cannot guarantee that every hint is removed or that external results remain appropriate.

The [manifest](public/agent-manifest.json) declares the [network](public/research_router_multiagent.network.json). Browser actions in [site-actions.js](public/site-actions.js) expose board rendering, board state and age selection. See the [README](README.md) for a sample board payload and the differences between static hosting, Express and optional Python AG2.

Saved connection settings may include keys in browser storage. Requests use the selected endpoint. The static manifest does not advertise a hosted MCP facade. Verify the deployed configuration separately before submission.

## Local review

```bash
npm install
npm run lint
npm run build
npm run dev
```

Open http://localhost:3000/learn.html. The recorded example requires no credentials. Test model routing separately with an authorized connection.

## Submission checklist

- Confirm the live board, discovery files and required conformance checks on the submitted origin.
- Verify judge access and provide testing instructions for the chosen deployment.
- Add the public YouTube URL of the entrant’s full demonstration to Devpost once published. The short guide clip is supplemental.
