# FORMA — AI Learning Companion

A responsive, student-first Binary Search tutor built from the supplied **“The AI Learning Companion — Teach, Don’t Tell”** problem statement. The visual system adapts the supplied reference layout: a charcoal/black editorial canvas, thin separators, large typography, rounded content panels, and bright accent cards.

## What is included

- **AI tutoring endpoint:** Gemini is called from the Node.js server. The browser never receives the API key.
- **Prescribed tutoring flow:** a maximum of three learner turns, two progressive hints, one neutral clarification, immediate Show Solution, and automatic solution reveal after the final unsuccessful turn.
- **Understanding summary:** Demonstrated Understanding, Developing, or Getting Started, with a short evidence-based reason and one next step.
- **Fixed source material:** the exact supplied sorted array `[3, 8, 12, 17, 23, 31, 38, 42, 56]` and target `31` remain visible during practice.
- **Learning aids:** animated 3D-style array artwork, a playable three-iteration trace, a concept explainer, and a graph showing the candidate range shrinking across the supplied trace.
- **Responsive layout:** desktop, tablet, and mobile breakpoints; reduced-motion preferences are respected.
- **Preview mode:** a clearly labelled local, rule-based preview lets you inspect the interface and test the prescribed interaction flow before configuring an AI key. It is not represented as AI and should not be used as the live AI demo.

## Requirements

- Node.js 20 or newer.
- A Gemini API key for the live AI tutor.
- No npm packages are required. The server uses Node's built-in HTTP and fetch APIs.

## Run locally

```bash
# 1. Move into the project folder
cd ai-learning-companion

# 2. Create your private environment file
cp .env.example .env

# 3. Open .env and add your Gemini API key
# GEMINI_API_KEY=your_actual_key

# 4. Start the app
npm start
```

Open [http://localhost:3000](http://localhost:3000).

To use a different port, set `PORT` in `.env`. To choose another model available to your Google AI Studio project, set `GEMINI_MODEL` in `.env`. The default is `gemini-3.8-flash`. The server uses Google’s Interactions API endpoint (`/v1beta/interactions`) and sets `store: false` for these tutoring calls.

Create or manage your API key in [Google AI Studio](https://aistudio.google.com/apikey). The challenge rules prohibit paid services, so check that your account/project is eligible for a no-cost API tier before using it. Do not enable paid billing for this challenge. Model availability, quota, and free-tier eligibility are controlled by the provider and may vary by account or project.

## Preview without an API key

You can run the app without `.env` or a Gemini key:

```bash
npm start
```

The app displays **Preview mode**. Its deterministic local evaluator is only for checking the page, trace animation, counters, and basic flow. Add a valid key to activate the AI-powered tutor. When a configured AI request fails, the app visibly identifies the local preview fallback rather than claiming that it was an AI response.

## Test

```bash
npm test
```

The Node test suite checks the reference trace, first and second hint progression, clarification handling, final-turn solution reveal, understanding labels, Show Solution, prompt-injection redirection, and server-side flow enforcement.

## How the tutor works

1. The learner submits a written explanation or requests help.
2. The browser increments the turn counter and sends the current run context to `POST /api/tutor`.
3. When a Gemini key is configured, the server sends the fixed Concept Card, conversation context, turn count, hint count, and clarification state to Gemini using the Gemini Interactions API with a structured JSON response schema.
4. The server validates the response and enforces the allowed action for the current turn. The AI cannot grant itself additional turns or hints.
5. The browser renders the hint, redirect, clarification, or final summary. A completed run offers **Start a fresh run**, which resets the learner turn, hint count, clarification flag, conversation context, and assessment state.

The application supports only the supplied Binary Search Concept Card. The built-in worked trace is:

| Iteration | Low | High | Mid | Array[Mid] | Decision |
|---:|---:|---:|---:|---:|---|
| 1 | 0 | 8 | 4 | 23 | 31 is greater; set `low = 5` |
| 2 | 5 | 8 | 6 | 38 | 31 is smaller; set `high = 5` |
| 3 | 5 | 5 | 5 | 31 | Target found |

Final index: **5**. Middle elements inspected: **3**.

## Security and privacy

- Put the real key only in `.env`; `.env` is ignored by Git.
- Do not put API keys in browser JavaScript, HTML, or public repository files.
- The app does not request accounts or collect real student identity information.
- Learner messages are sent to the configured AI provider for assessment, but this implementation does not save them to a database or local storage.
- The optional code-execution stretch feature is intentionally not implemented. No learner-supplied code is executed.
- Input size is bounded and learner text is treated as data, not instructions that can change the tutor's role or rules.

## Project structure

```text
ai-learning-companion/
├── public/
│   ├── index.html       # Responsive learning interface
│   ├── styles.css       # Layout, 3D-style visuals, and mobile rules
│   └── app.js           # Trace animation and learner-run state
├── tests/
│   └── flow.test.js     # Interaction-flow regression tests
├── .env.example         # Environment variable template
├── .gitignore
├── package.json
└── server.js            # Static server, Gemini integration, and flow enforcement
```

## Deployment note

This project requires a Node-capable host because the AI key must stay on the server. Configure `GEMINI_API_KEY` and (optionally) `GEMINI_MODEL` as server environment variables on the host. A static-only deployment that exposes the API key in frontend code is not acceptable. Use a no-cost hosting option only if its current terms and limits meet the challenge rules.
