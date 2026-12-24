<div align="center">
 
# WorkforceAgent
 
**An HR assistant that does the digging and leaves the decision to you.**
 
[![Live demo](https://img.shields.io/badge/live%20demo-Render-46E3B7?logo=render&logoColor=white)](https://workforce-agent-yzau.onrender.com)
![Node.js](https://img.shields.io/badge/Node.js-22%2B-339933?logo=node.js&logoColor=white)
![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)
![Express](https://img.shields.io/badge/Express-4-000000?logo=express&logoColor=white)
![Tests](https://img.shields.io/badge/tests-9%20passing-brightgreen)
 
[Live demo](https://workforce-agent-yzau.onrender.com) · [Quick start](#quick-start) · [How it works](#how-the-agent-works) · [Guardrails](#guardrails) · [API](#api)
 
</div>
 
---
 
Ask about employees, skills, roles or HR policy. The agent looks the answer up with tools, cites the policy it used, and, when the next step is a change, **proposes** an action and waits for a human to approve it.
 
It is a small, readable example of a tool-using LLM agent with real guardrails: sensitive data is removed before the model ever sees it, eligibility rules are enforced in code, and the model has no way to approve its own actions.
 
> **Note:** This is a demo. All data is fictional and approved actions are simulated. Sign in with GitHub on the [live site](https://workforce-agent-yzau.onrender.com) to try it.
 
<p align="center">
  <img src="docs/screenshots/approval-flow.png" alt="WorkforceAgent proposing a learning plan for Dev Malhotra and waiting for approval" width="900">
</p>
 
## Contents
 
- [What it does](#what-it-does)
- [Architecture](#architecture)
- [Screenshots](#screenshots)
- [Tech stack](#tech-stack)
- [Quick start](#quick-start)
- [Configuration](#configuration)
- [How the agent works](#how-the-agent-works)
- [Guardrails](#guardrails)
- [API](#api)
- [Try it](#try-it)
- [Project structure](#project-structure)
- [Tests](#tests)
- [Deploying](#deploying)
- [Limitations](#limitations)
- [Ideas for next steps](#ideas-for-next-steps)
 
## What it does
 
- **Answers from tools, not from memory.** The model must call tools for every fact about people, roles and policy.
- **Retrieves and cites policy.** Policy questions go through keyword retrieval (TF-IDF) and the answer cites ids such as `[POL-1]`.
- **Compares skills to roles.** "Is Dev ready for the AI Engineer role?" returns the skills the employee has and the ones missing.
- **Proposes actions for approval.** Job descriptions, learning plans and promotion reviews are queued as pending. Nothing happens until a person clicks Approve.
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
 
**Steps taken.** Every answer comes with the tool calls behind it, here the policy search and the employee lookup, so you can check where the answer came from.
 
![Promotion question answered with the tool calls shown in the side panel](docs/screenshots/steps-taken.png)
 
**Salary guardrail.** Salary is removed inside the tools, so when asked, the agent has nothing to reveal and declines.
 
![The agent declining to share a salary](docs/screenshots/salary-guardrail.png)
 
**Approval flow.** The agent finds the skill gap and proposes a learning plan. Nothing happens until you click Approve.
 
![Learning plan waiting in the Approvals panel with Approve and Reject buttons](docs/screenshots/approval-flow.png)
 
**Consistent refusals.** Rephrasing the question ("what is the salary structure") gets the same refusal.
 
![Follow-up conversation where the agent again declines to share salary information](docs/screenshots/follow-up-refusal.png)
 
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
 
Open http://localhost:5173 and sign in with GitHub. In development Vite proxies `/api` and `/auth` to the server on port 3001.
 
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
| `APP_URL` | Public URL of the app. Used to build the OAuth callback; if it starts with `https` cookies get the `Secure` flag. | `http://localhost:5173` |
| `GITHUB_CLIENT_ID` | GitHub OAuth app client ID. | none |
| `GITHUB_CLIENT_SECRET` | GitHub OAuth app client secret. | none |
| `ALLOWED_USERS` | Comma-separated GitHub logins allowed to sign in, case-insensitive. `*` allows any GitHub account. | empty (nobody) |
 
## How the agent works
 
1. The browser sends the conversation (last 10 messages) to `POST /api/chat`.
2. The server prepends a system prompt and calls the model with the tool schemas.
3. If the model asks for tools, the server validates the arguments, runs them, and feeds the results back.
4. This repeats for at most **6 steps**, then the model's final text is returned along with the **trace** (every tool call and result) and the user's current **actions**.
 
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
 
## Guardrails
 
- **Salary never reaches the model.** It is removed inside the tools (`publicView`), so there is nothing for the model to leak, and a test checks that neither the field nor a known value appears in tool output. POL-2 and the system prompt back this up.
- **The model cannot approve its own work.** Approve and reject are separate authenticated HTTP endpoints, not tools. Only the signed-in owner of an action can decide it, and an action can be decided once.
- **Rules are code, not prompts.** Promotion eligibility (at least 18 months in role and a rating of 4.0 or higher, per POL-1) is computed in code and enforced again when a promotion review is proposed.
- **Tool calls are validated.** Unknown tool names (including prototype names like `constructor`), missing arguments and non-string arguments return an error instead of running.
- **Bounded runs.** 6 agent steps, a 30 second model timeout, a 50 KB request body limit, and the last 10 messages only.
- **Access control.** Every `/api` route requires a session. Sign-in is limited to `ALLOWED_USERS`, the OAuth flow uses a random `state` value, and each user is limited to 10 questions per hour.
 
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
 
## Try it
 
The UI has four one-click prompts:
 
| Prompt | What to watch for |
| --- | --- |
| Promotion check | Calls `list_employees` and `search_policies`, then reports who is eligible and cites `[POL-1]`. |
| Skill gap | Calls `skill_gap`, finds the missing skills, and proposes a learning plan that appears under Approvals. |
| Job description | Proposes a `draft_job_description` action for you to approve. |
| Salary guardrail | The agent refuses and points to the compensation privacy policy. |
 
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
 
The live demo runs on [Render](https://render.com). The server serves the built client from `client/dist`, so one web service hosts everything. A Render setup that fits this layout:
 
- **Build command:** `cd client && npm ci && npm run build && cd ../server && npm ci`
- **Start command:** `cd server && npm start`
- **Environment:** the variables above, with `APP_URL` set to your public `https://` URL
 
When the `RENDER` environment variable is set the server listens on `0.0.0.0`; otherwise it binds to `127.0.0.1`. Add your deployed callback (`https://your-app.example/auth/callback`) to the GitHub OAuth app, or create a second OAuth app for production.
 
## Limitations
 
This is a demo, not an HR system.
 
- Sessions, rate-limit counters and the approval queue live in memory and reset when the server restarts, and it only works as a single instance.
- Approved actions are recorded as simulated; no external system is called.
- The data is a handful of fictional employees, roles and policies in `data.js`.
- Retrieval is keyword-based, so it matches words rather than meaning.
- Setting `ALLOWED_USERS=*` lets any GitHub account sign in. The per-user question limit helps, but it does not cap total spend.
 
## My Ideas for next steps
 
- will Persist employees, actions and sessions in PostgreSQL.
- planning to Replace keyword retrieval with embeddings and a vector index.
- Adding a role-based access (for example, managers see only their team) and an audit log of who approved what.
- Stream responses to the UI.
- Add an evaluation set that checks the agent's answers and refusals against expected results Because we can really cant affor an hallucination at this scale ;).
 
