import { authRoutes, requireAuth } from "./auth.js";
import express from "express";
import { fileURLToPath } from "node:url";
import { runAgent } from "./agent.js";
import { actions, decide } from "./tools.js";

const app = express();
app.use(express.json({ limit: "50kb" }));

authRoutes(app);
app.use("/api", requireAuth);
app.get("/api/me", (req, res) => res.json({ login: req.user }));

app.post("/api/chat", async (req, res) => {
  const m = req.body?.messages;
  const valid = Array.isArray(m) && m.length > 0 && m.every((x) => ["user", "assistant"].includes(x?.role) && typeof x.content === "string");
  if (!valid) return res.status(400).json({ error: "Send a list of user and assistant messages" });
  try {
    res.json(await runAgent(m.slice(-10).map(({ role, content }) => ({ role, content }))));
  } catch (e) {
    res.status(502).json({ error: e.message });
  }
});
app.get("/api/actions", (req, res) => res.json({ actions }));
app.post("/api/actions/:id/:decision", (req, res) => {
  const a = decide(req.params.id, req.params.decision);
  a ? res.json(a) : res.status(400).json({ error: "Action not found or already decided" });
});

app.use(express.static(fileURLToPath(new URL("../client/dist", import.meta.url))));

const port = process.env.PORT || 3001;
const host = process.env.RENDER ? "0.0.0.0" : "127.0.0.1";
app.listen(port, host, () => console.log(`API on http://localhost:${port}`));
