import { randomBytes } from "node:crypto";

const sessions = new Map();
const HOUR = 3600_000;
const appUrl = () => process.env.APP_URL || "http://localhost:5173";
const random = () => randomBytes(32).toString("hex");

const cookie = (req, name) =>
  (req.headers.cookie || "").split("; ").find((c) => c.startsWith(`${name}=`))?.slice(name.length + 1);

const setCookie = (res, name, value, maxAge) =>
  res.append("Set-Cookie", `${name}=${value}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}${appUrl().startsWith("https") ? "; Secure" : ""}`);

export const isAllowed = (login) =>
  (process.env.ALLOWED_USERS || "").toLowerCase().split(",").map((s) => s.trim()).filter(Boolean).some((u) => u === "*" || u === String(login).toLowerCase());

export function createSession(login) {
  const id = random();
  sessions.set(id, { login, expires: Date.now() + 8 * HOUR });
  return id;
}

export function requireAuth(req, res, next) {
  const s = sessions.get(cookie(req, "session"));
  if (!s || s.expires < Date.now()) return res.status(401).json({ error: "Sign in required" });
  req.user = s.login;
  next();
}

export function authRoutes(app) {
  app.get("/auth/login", (req, res) => {
    const state = random();
    setCookie(res, "state", state, 600);
    const q = new URLSearchParams({ client_id: process.env.GITHUB_CLIENT_ID, redirect_uri: `${appUrl()}/auth/callback`, state });
    res.redirect(`https://github.com/login/oauth/authorize?${q}`);
  });

  app.get("/auth/callback", async (req, res) => {
    const { code, state } = req.query;
    if (!code || !state || state !== cookie(req, "state")) return res.status(400).send("Invalid sign-in request");
    try {
      const token = await (await fetch("https://github.com/login/oauth/access_token", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ client_id: process.env.GITHUB_CLIENT_ID, client_secret: process.env.GITHUB_CLIENT_SECRET, code, redirect_uri: `${appUrl()}/auth/callback` }),
        signal: AbortSignal.timeout(10000)
      })).json();
      if (!token.access_token) return res.status(401).send("Sign-in failed");
      const user = await (await fetch("https://api.github.com/user", {
        headers: { Authorization: `Bearer ${token.access_token}`, "User-Agent": "workforce-agent" },
        signal: AbortSignal.timeout(10000)
      })).json();
      if (!user.login || !isAllowed(user.login)) return res.status(403).send("This account is not allowed");
      setCookie(res, "session", createSession(user.login), 8 * 3600);
      res.redirect(appUrl());
    } catch {
      res.status(502).send("Could not reach GitHub");
    }
  });

  app.post("/auth/logout", (req, res) => {
    sessions.delete(cookie(req, "session"));
    setCookie(res, "session", "", 0);
    res.json({ ok: true });
  });
}
