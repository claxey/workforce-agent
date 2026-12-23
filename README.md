# WorkforceAgent

A small HR agent: it answers questions over fictional workforce data, retrieves policy text (TF-IDF RAG), and proposes actions that a human must approve.

React UI -> Express API -> agent loop (Groq tool calling) -> tools / policy retrieval -> approval queue

## Run (Node 22+)
```
cd server && npm install && cp .env.example .env   # add your Groq key
npm start
# second terminal
cd client && npm install && npm run dev            # http://localhost:5173
```

## Sign-in (GitHub OAuth)
Create an OAuth app at GitHub > Settings > Developer settings. Homepage `http://localhost:5173`, callback `http://localhost:5173/auth/callback`. Put the client ID and secret in `server/.env`. Only logins in `ALLOWED_USERS` can sign in.

## Guardrails
- Salary is stripped inside the tools, so the model never receives it.
- Actions are only queued; approval is a separate endpoint the model cannot call.
- Promotion eligibility is computed in code, not by the model.

## Limits
Demo only: in-memory sessions and state, one shared approval queue, simulated actions, fictional data.

## Tests
`cd server && npm test`
