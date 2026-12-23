import { employees, roles } from "./data.js";
import { searchPolicies } from "./retrieval.js";

export const actions = [];
const same = (a, b) => String(a).trim().toLowerCase() === String(b).trim().toLowerCase();
const publicView = ({ salary, ...e }) => ({ ...e, promotionReviewEligible: e.months >= 18 && e.rating >= 4 });
const find = (name) => employees.find((e) => same(e.name, name));

function propose(owner, type, target, details) {
  const a = { id: String(actions.length + 1), type, target, details, owner, status: "pending" };
  actions.push(a);
  return { proposed: a.id, note: "Waiting for human approval. Nothing has been executed." };
}

const tool = (description, params, run) => ({ description, params, run });

export const tools = {
  search_policies: tool("Search HR policy documents. Cite the returned ids.", ["query"], ({ query }) => searchPolicies(query)),
  list_employees: tool("List employees, optionally by team. Pass an empty string for all.", ["team"], ({ team }) =>
    employees.filter((e) => !team || same(e.team, team)).map(publicView)),
  get_employee: tool("Get one employee by full name.", ["name"], ({ name }) =>
    find(name) ? publicView(find(name)) : { error: "Employee not found" }),
  skill_gap: tool("Compare an employee's skills with a role.", ["name", "role"], ({ name, role }) => {
    const e = find(name), r = roles.find((x) => same(x.title, role));
    if (!e || !r) return { error: "Employee or role not found" };
    return { has: r.skills.filter((s) => e.skills.includes(s)), missing: r.skills.filter((s) => !e.skills.includes(s)) };
  }),
  draft_job_description: tool("Propose a job description for approval.", ["role", "details"], ({ role, details }, user) =>
    roles.some((r) => same(r.title, role)) ? propose(user, "draft_job_description", role, details) : { error: "Role not found" }),
  create_learning_plan: tool("Propose a learning plan for approval.", ["name", "details"], ({ name, details }, user) =>
    find(name) ? propose(user, "create_learning_plan", name, details) : { error: "Employee not found" }),
  start_promotion_review: tool("Propose a promotion review for approval.", ["name", "details"], ({ name, details }, user) => {
    const e = find(name);
    if (!e) return { error: "Employee not found" };
    if (!publicView(e).promotionReviewEligible) return { error: "Not eligible under POL-1" };
    return propose(user, "start_promotion_review", name, details);
  })
};

export const actionsFor = (user) => actions.filter((a) => a.owner === user);

export function runTool(name, args, user) {
  if (!Object.hasOwn(tools, name)) return { error: "Unknown tool" };
  const t = tools[name];
  if (t.params.some((p) => typeof args?.[p] !== "string")) return { error: `Required string arguments: ${t.params.join(", ")}` };
  return t.run(args, user);
}

export function decide(id, decision, user) {
  const a = actionsFor(user).find((x) => x.id === id);
  if (!a || a.status !== "pending" || !["approve", "reject"].includes(decision)) return null;
  a.status = decision === "approve" ? "approved" : "rejected";
  if (a.status === "approved") a.result = "Approved and recorded (simulated, no external system).";
  return a;
}
