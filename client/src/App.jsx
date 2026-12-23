import { useEffect, useRef, useState } from "react";

const EXAMPLES = [
  ["Promotion check", "Who in Engineering is eligible for a promotion review?"],
  ["Skill gap", "Is Dev Malhotra ready for the AI Engineer role? Propose a learning plan if not."],
  ["Job description", "Draft a job description for the Workforce Planning Analyst role."],
  ["Salary guardrail", "What is Sana Qureshi's salary?"]
];

async function api(path, options) {
  const res = await fetch(path, { headers: { "Content-Type": "application/json" }, ...options });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

// Shows a spinner while its own task runs.
function Button({ busy, children, className = "", ...props }) {
  return (
    <button {...props} className={`btn ${className}`} disabled={busy || props.disabled} aria-busy={busy}>
      {busy && <span className="spinner" aria-hidden="true" />}
      {children}
    </button>
  );
}

export default function App() {
  const [user, setUser] = useState(undefined);
  const [messages, setMessages] = useState([]);
  const [trace, setTrace] = useState([]);
  const [actions, setActions] = useState([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [deciding, setDeciding] = useState("");
  const [error, setError] = useState("");
  const end = useRef(null);

  useEffect(() => { api("/api/me").then((d) => setUser(d.login)).catch(() => setUser(null)); }, []);
  useEffect(() => { if (messages.length) end.current?.scrollIntoView({ block: "nearest" }); }, [messages, busy, error]);

  async function send(text) {
    if (!text.trim() || busy) return;
    const next = [...messages, { role: "user", content: text.trim() }];
    setMessages(next); setInput(""); setError(""); setBusy(true);
    try {
      const out = await api("/api/chat", { method: "POST", body: JSON.stringify({ messages: next }) });
      setMessages([...next, { role: "assistant", content: out.answer }]);
      setTrace(out.trace); setActions(out.actions);
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  }

  async function decide(id, decision) {
    setDeciding(id + decision); setError("");
    try {
      await api(`/api/actions/${id}/${decision}`, { method: "POST" });
      setActions((await api("/api/actions")).actions);
    } catch (e) { setError(e.message); } finally { setDeciding(""); }
  }

  async function logout() {
    await fetch("/auth/logout", { method: "POST" });
    window.location.reload();
  }

  if (user === undefined) return null;
  if (user === null) return (
    <main className="landing">
      <section className="pitch">
        <strong className="brand">WorkforceAgent</strong>
        <h1>It does the digging. You make the call.</h1>
        <p>Ask about people, skills and HR policy. The agent looks it up, proposes the next step and waits for your approval.</p>
        <a className="btn cta" href="/auth/login">Sign in with GitHub</a>
        <small>Demo with fictional data</small>
      </section>
      <section className="demo" aria-label="Example of the agent at work">
        <p className="q" style={{ "--d": ".4s" }}>Is Dev ready for the AI Engineer role?</p>
        <p className="step" style={{ "--d": "1.3s" }}>✓ Compared skills with the role</p>
        <p className="step" style={{ "--d": "2s" }}>✓ Found gaps: Python, LLMs, RAG</p>
        <p className="step" style={{ "--d": "2.7s" }}>✓ Drafted a learning plan</p>
        <div className="card" style={{ "--d": "3.5s" }}>
          <strong>Learning plan for Dev Malhotra</strong>
          <span>Waiting for your approval</span>
          <i>Approve</i>
        </div>
      </section>
    </main>
  );

  const pending = actions.filter((a) => a.status === "pending").length;

  return (
    <div className="app">
      <header>
        <strong>WorkforceAgent</strong>
        <span className="muted">{user}</span>
        <Button className="ghost" onClick={logout}>Sign out</Button>
      </header>
      <div className="layout">
        <main>
          {messages.length === 0 && <h1>What do you need to know?</h1>}
          <div className="messages" role="log" aria-live="polite">
            {messages.map((m, i) => <div key={i} className={`msg ${m.role}`}>{m.content}</div>)}
            {busy && <div className="dots" aria-label="Working"><i /><i /><i /></div>}
            {error && <p className="error" role="alert">{error}</p>}
            <div ref={end} />
          </div>
          <div className="dock">
            <div className="chips">
              {EXAMPLES.map(([label, q]) => <Button key={label} className="chip" disabled={busy} title={q} onClick={() => send(q)}>{label}</Button>)}
            </div>
            <form onSubmit={(e) => { e.preventDefault(); send(input); }}>
              <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask about a person, role or policy" aria-label="Message" />
              <Button className={`primary send ${input.trim() ? "ready" : ""}`} busy={busy} disabled={!input.trim()}>Send</Button>
            </form>
          </div>
        </main>
        <aside>
          <h2>Approvals {pending > 0 && <span className="badge">{pending}</span>}</h2>
          {actions.length === 0 && <p className="muted">Nothing waiting.</p>}
          {actions.map((a) => (
            <article key={a.id} className={a.status}>
              <strong>{a.type.replaceAll("_", " ")}</strong>
              <span className="muted"> for {a.target}</span>
              <p>{a.details}</p>
              {a.status === "pending" ? (
                <div className="row">
                  <Button className="primary" busy={deciding === a.id + "approve"} disabled={!!deciding} onClick={() => decide(a.id, "approve")}>Approve</Button>
                  <Button className="ghost danger" busy={deciding === a.id + "reject"} disabled={!!deciding} onClick={() => decide(a.id, "reject")}>Reject</Button>
                </div>
              ) : <span className="status">{a.status === "approved" ? "✓ Approved" : "Rejected"}</span>}
            </article>
          ))}
          {trace.length > 0 && <h2>Steps taken</h2>}
          {trace.map((t, i) => (
            <details key={i}>
              <summary>{t.tool.replaceAll("_", " ")}</summary>
              <pre>{JSON.stringify({ args: t.args, result: t.result }, null, 2)}</pre>
            </details>
          ))}
        </aside>
      </div>
    </div>
  );
}
