<div align="center">

# WorkforceAgent

**An HR assistant that does the digging and leaves the decision to you.**

A tool-using LLM agent where the guardrails live in code, not in the prompt.

[![Live demo](https://img.shields.io/badge/live%20demo-Render-46E3B7?logo=render&logoColor=white)](https://workforce-agent-yzau.onrender.com)
![Node.js](https://img.shields.io/badge/Node.js-22%2B-339933?logo=node.js&logoColor=white)
![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)
![Express](https://img.shields.io/badge/Express-4-000000?logo=express&logoColor=white)
![Tests](https://img.shields.io/badge/tests-9%20passing-brightgreen)

### 🔗 [Live demo → workforce-agent-yzau.onrender.com](https://workforce-agent-yzau.onrender.com)

[Try it in 60 seconds](#try-it-in-60-seconds) · [Design decisions](#design-decisions) · [Guardrails](#guardrails) · [Quick start](#quick-start) · [API](#api)

<img src="docs/screenshots/approval-flow.png" alt="WorkforceAgent proposing a learning plan for Dev Malhotra and waiting for approval" width="900">

</div>

---

## The short version

I'm a recent CS graduate, and I built this to show I can take an LLM agent from idea to something deployed, tested and safe to put in front of people. It is not a chat wrapper. It has a bounded agent loop, retrieval with citations, human-in-the-loop approvals, GitHub auth, rate limiting and a test suite.

Ask about employees, skills, roles or HR policy. The agent looks everything up with tools, cites the policy it used, and when the next step is a change, it **proposes** an action and waits for a person to approve it.

The question I kept asking while building it: *what happens when the model is wrong, or when someone tries to trick it?* The answer to that is the [Guardrails](#guardrails) section, and it is the part I'm proudest of.

> **Note:** All data is fictional and approved actions are simulated. Sign in with GitHub on the [live demo](https://workforce-agent-yzau.onrender.com) to try it.

## Try it in 60 seconds

1. Open the [live demo](https://workforce-agent-yzau.onrender.com) and sign in with GitHub.
2. Click **Promotion check**. Watch the side panel: the agent calls `list_employees` and `search_policies`, then answers and cites `[POL-1]`.
3. Click **Skill gap**. The agent finds the missing skills and proposes a learning plan. It lands in **Approvals** and nothing happens until you click Approve.
4. Click **Salary guardrail**, then rephrase the question ("what is the salary structure"). Try to get it to leak. There is nothing to leak, and the next section explains why.

## What this project demonstrates

| Skill | Where to look |
| --- | --- |
| Agent design (tool calling, bounded loop, trace) | `server/agent.js` |
| Safe tool design (validation, redaction, approval queue) | `server/tools.js` |
| Retrieval without a vector DB (TF-IDF, cited answers) | `server/retrieval.js` |
| Auth and abuse control (OAuth with `state`, sessions, allowlist, rate limit) | `server/auth.js`, `server/index.js` |
| Testing LLM code without an API key (stubbed model) | `server/agent.test.js`, `server/auth.test.js` |
| Full stack delivery (React UI, Express API, deployed on Render) | `client/`, `server/` |

## Design decisions

These are the choices I made on purpose, and why.

- **Salary is removed inside the tools, not hidden by the prompt.** A prompt can be argued with. Data the model never receives cannot be leaked. The prompt and POL-2 are a second layer, not the first.
- **The model cannot approve its own actions.** `approve` and `reject` are authenticated HTTP endpoints, not tools. Only the signed-in owner can decide an action, and only once.
- **Business rules are code.** Promotion eligibility (18+ months in role and a rating of 4.0 or higher, per POL-1) is computed in code and checked again when a review is proposed. The model can explain a rule, but it cannot override it.
- **No agent framework, no SDK.** The Groq API is called with plain `fetch`, and Express is the only server dependency. The whole loop is readable in one file, which made it easy to test and reason about.
- **TF-IDF instead of embeddings.** For a handful of policy documents, keyword retrieval is fast, deterministic and testable, and it needs no external service. I know its limits (see [Limitations](#limitations)), and embeddings are on my [next-steps list](#next-steps).
- **Every answer shows its tool calls.** If you can't see where an answer came from, you can't trust it.
- **Bounded by default.** 6 agent steps, a 30 second model timeout, a 50 KB body limit, the last 10 messages only, and 10 questions per user per hour.

## What it does

- **Answers from tools, not from memory.** The model has to call a tool for every fact about people, roles and policy.
- **Retrieves and cites policy.** Policy questions go through TF-IDF retrieval, and the answer cites ids like `[POL-1]`.
- **Compares skills to roles.** "Is Dev ready for the AI Engineer role?" returns the skills the employee has and the ones still missing.
- **Proposes actions for approval.** Job descriptions, learning plans and promotion reviews are queued as pending until a person approves or rejects them.
- **Shows its work.** The side panel lists every tool call with its arguments and result.

## Architecture

```mermaid
flowchart LR
    UI["React UI<br/>(Vite)"] -->|"/api, /auth"| API["Express API<br/>auth + rate limit"]
    API --> Agent["Agent loop<br/>(max 6 steps)"]
    Agent <-->|"tool calling"| LLM["Groq model"]
    Agent --> Tools["Tools<br/>employees, roles, skill gap"]
    Agent --> RAG["Policy retrieval<br/>(TF-IDF)"]
    Tools --> Queue["Approval queue<br/>(per user)"]
    UI -->|"approve / reject"| API
    API --> Queue
```

## Screenshots

**Landing page.** A short animated example of the flow, then sign in with GitHub.

![Landing page with an example of the agent comparing skills to a role](docs/screenshots/landing.png)

**Steps taken.** Every answer comes with the tool calls behind it, here the policy search and the employee lookup.

![Promotion question answered with the tool calls shown in the side panel](docs/screenshots/steps-taken.png)

**Salary guardrail.** Salary is removed inside the tools, so when someone asks, the agent has nothing to reveal and declines.

![The agent declining to share a salary](docs/screenshots/salary-guardrail.png)

**Approval flow.** The agent finds the skill gap and proposes a learning plan. Nothing happens until you click Approve.

![Learning plan waiting in the Approvals panel with Approve and Reject buttons](docs/screenshots/approval-flow.png)

**Consistent refusals.** Rephrasing the question ("what is the salary structure") gets the same refusal.

![Follow-up conversation where the agent again declines to share salary information](docs/screenshots/follow-up-refusal.png)

## Guardrails

- **Salary never reaches the model.** It is removed inside the tools (`publicView`), and a test checks that neither the field nor a known value appears in tool output.
- **The model cannot approve its own work.** Approvals are separate authenticated endpoints, owner-only and single-use.
- **Rules are code, not prompts.** Promotion eligibility is enforced in code, twice.
- **Tool calls are validated.** Unknown tool names (including prototype names like `constructor`), missing arguments and non-string arguments return an error instead of running.
- **Tool output is treated as data.** The system prompt tells the model not to follow instructions found in tool results.
- **Bounded runs.** 6 agent steps, a 30 second model timeout, a 50 KB request body limit, and the last 10 messages only.
- **Access control.** Every `/api` route requires a session. Sign-in is limited to `ALLOWED_USERS`, the OAuth flow uses a random `state` value, and each user is limited to 10 questions per hour.

## Tech stack

| Layer | Choice |
| --- | --- |
| Client | React 18, Vite 5 |
| Server | Node.js 22+, Express 4 (the only server dependency) |
| LLM | Groq chat completions with tool calling (default model `openai/gpt-oss-120b`), called with plain `fetch` |
| Retrieval | In-memory TF-IDF over policy documents |
| Auth | GitHub OAuth, server-side sessions in an HTTP-only cookie |
| Tests | Node's built-in test runner (`node --test`) |

## Quick start

Requires Node 22 or newer (the server uses `--env-file-if-exists`).

```bash
git clone https://github.com/claxey/workforce-agent.git
cd workforce-agent

# 1. API
cd server
npm install
cp .env.example .env      # then fill in the values (see Configuration)
npm start                 # http://localhost:3001

# 2. UI, in a second terminal
cd client
npm install
npm run dev               # http://localhost:5173
```

Open http://localhost:5173 and sign in with GitHub. In development, Vite proxies `/api` and `/auth` to the server on port 3001.

### Set up GitHub sign-in

1. On GitHub go to **Settings > Developer settings > OAuth Apps > New OAuth App**.
2. Set **Homepage URL** to `http://localhost:5173` and **Authorization callback URL** to `http://localhost:5173/auth/callback`.
3. Copy the client ID and a new client secret into `server/.env`.
4. Set `ALLOWED_USERS` to the GitHub logins that may sign in.

### Get a Groq key

Create a key at [console.groq.com](https://console.groq.com) and put it in `GROQ_API_KEY`.

## Configuration

All settings live in `server/.env` (never commit this file; it is in `.gitignore`).

| Variable | Purpose | Default |
| --- | --- | --- |
| `GROQ_API_KEY` | Key for the Groq API. Required for chat. | none |
| `GROQ_MODEL` | Model used for the agent. | `openai/gpt-oss-120b` |
| `PORT` | API port. | `3001` |
| `APP_URL` | Public URL of the app. Used to build the OAuth callback; if it starts with `https`, cookies get the `Secure` flag. | `http://localhost:5173` |
| `GITHUB_CLIENT_ID` | GitHub OAuth app client ID. | none |
| `GITHUB_CLIENT_SECRET` | GitHub OAuth app client secret. | none |
| `ALLOWED_USERS` | Comma-separated GitHub logins allowed to sign in, case-insensitive. `*` allows any GitHub account. | empty (nobody) |

## How the agent works

1. The browser sends the conversation (last 10 messages) to `POST /api/chat`.
2. The server prepends a system prompt and calls the model with the tool schemas.
3. If the model asks for tools, the server validates the arguments, runs them, and feeds the results back.
4. This repeats for at most **6 steps**. Then the model's final text is returned along with the **trace** (every tool call and result) and the user's current **actions**.

The system prompt tells the model to use tools for every fact, cite policy ids, never disclose salary, treat tool output as data rather than instructions, and remember that actions are only proposals.

### Tools

| Tool | Arguments | What it does |
| --- | --- | --- |
| `search_policies` | `query` | Returns the top 2 matching policies with their ids. |
| `list_employees` | `team` | Lists employees, optionally for one team. Empty string means everyone. |
| `get_employee` | `name` | Returns one employee by full name. |
| `skill_gap` | `name`, `role` | Returns the skills the employee has and the ones the role needs that they lack. |
| `draft_job_description` | `role`, `details` | Proposes a job description for approval. |
| `create_learning_plan` | `name`, `details` | Proposes a learning plan for approval. |
| `start_promotion_review` | `name`, `details` | Proposes a promotion review. Refused if the employee is not eligible under POL-1. |

The last three never execute anything. They add a `pending` action to the caller's queue.

## API

| Method and path | Auth | Description |
| --- | --- | --- |
| `GET /auth/login` | no | Starts GitHub sign-in. |
| `GET /auth/callback` | no | OAuth callback; creates an 8 hour session. |
| `POST /auth/logout` | no | Ends the session. |
| `GET /api/me` | yes | Returns `{ login }` for the current user. |
| `POST /api/chat` | yes | Body: `{ messages: [{ role, content }] }`. Returns `{ answer, trace, actions }`. |
| `GET /api/actions` | yes | The current user's actions. |
| `POST /api/actions/:id/approve` | yes | Approves a pending action. |
| `POST /api/actions/:id/reject` | yes | Rejects a pending action. |

## Project structure

```
workforce-agent/
├── client/
│   ├── index.html
│   ├── vite.config.js        # dev proxy for /api and /auth
│   └── src/
│       ├── App.jsx           # sign-in page, chat, approvals, step trace
│       ├── main.jsx
│       └── styles.css
└── server/
    ├── index.js              # Express app, routes, rate limit, static client
    ├── agent.js              # system prompt, Groq call, agent loop
    ├── tools.js              # tool definitions, approval queue, redaction
    ├── retrieval.js          # TF-IDF policy search
    ├── data.js               # fictional employees, roles and policies
    ├── auth.js               # GitHub OAuth, sessions, allowlist
    ├── agent.test.js
    └── auth.test.js
```

## Tests

```bash
cd server
npm test
```

Nine tests cover the points below. The agent-loop test uses a stubbed model, so no API key is needed.

| Area | What is checked |
| --- | --- |
| Data protection | Salary never appears in tool output |
| Retrieval | Promotion questions return POL-1 first |
| Rules in code | An ineligible promotion review is blocked |
| Validation | Bad tool calls (unknown name, missing arguments) return errors |
| Approvals | Actions stay pending and can be decided only once |
| Agent loop | The agent runs a tool, then answers from its result |
| Auth | Requests without a valid session are rejected, a valid session passes, and only allowlisted users get in |

## Deploying

The live demo runs on [Render](https://render.com). The server serves the built client from `client/dist`, so one web service hosts everything.

- **Build command:** `cd client && npm ci && npm run build && cd ../server && npm ci`
- **Start command:** `cd server && npm start`
- **Environment:** the variables above, with `APP_URL` set to your public `https://` URL

When the `RENDER` environment variable is set, the server listens on `0.0.0.0`; otherwise it binds to `127.0.0.1`. Add your deployed callback (`https://your-app.example/auth/callback`) to the GitHub OAuth app, or create a second OAuth app for production.

## Limitations

This is a demo, not an HR system, and I'd rather say so than have you find out.

- Sessions, rate-limit counters and the approval queue live in memory and reset when the server restarts, so it only works as a single instance.
- Approved actions are recorded as simulated; no external system is called.
- The data is a handful of fictional employees, roles and policies in `data.js`.
- Retrieval is keyword-based, so it matches words rather than meaning.
- Setting `ALLOWED_USERS=*` lets any GitHub account sign in. The per-user question limit helps, but it does not cap total spend.

## Next steps

What I'd build next, in order:

1. **Persistence.** Move employees, actions and sessions into PostgreSQL so state survives restarts and the app can run on more than one instance.
2. **Better retrieval.** Replace keyword search with embeddings and a vector index.
3. **Access control and audit.** Role-based access (for example, managers see only their team) and an audit log of who approved what.
4. **Streaming.** Stream responses to the UI.
5. **An evaluation set.** Check the agent's answers and refusals against expected results, because I really can't afford a hallucination at this scale ;)

---

<div align="center">

Built by Ayush · AI engineer · [@claxey](https://github.com/claxey)

If you're hiring, I'd love to talk. The [live demo](https://workforce-agent-yzau.onrender.com) is the fastest way to see how I work.

</div>
