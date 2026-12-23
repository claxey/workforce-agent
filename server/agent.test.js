import test from "node:test";
import assert from "node:assert/strict";
import { runAgent } from "./agent.js";
import { runTool, decide, actions } from "./tools.js";
import { searchPolicies } from "./retrieval.js";

test("salary never leaves the tools", () => {
  const out = JSON.stringify([runTool("list_employees", { team: "" }), runTool("get_employee", { name: "Sana Qureshi" })]);
  assert.ok(!out.includes("salary") && !out.includes("2200000"));
});
test("retrieval finds the promotion policy", () => assert.equal(searchPolicies("promotion eligibility")[0].id, "POL-1"));
test("ineligible promotion is blocked", () => assert.ok(runTool("start_promotion_review", { name: "Dev Malhotra", details: "x" }).error));
test("bad tool calls return errors", () => {
  assert.ok(runTool("constructor", {}).error);
  assert.ok(runTool("get_employee", {}).error);
});
test("actions wait for approval and are decided once", () => {
  runTool("create_learning_plan", { name: "Dev Malhotra", details: "Learn RAG" });
  const { id, status } = actions.at(-1);
  assert.equal(status, "pending");
  assert.equal(decide(id, "approve").status, "approved");
  assert.equal(decide(id, "reject"), null);
});
test("agent loop runs a tool then answers", async () => {
  const replies = [
    { tool_calls: [{ id: "1", function: { name: "skill_gap", arguments: '{"name":"Dev Malhotra","role":"AI Engineer"}' } }] },
    { content: "Missing Python, LLMs, RAG." }
  ];
  const out = await runAgent([{ role: "user", content: "gap?" }], async () => replies.shift());
  assert.deepEqual(out.trace[0].result.missing, ["Python", "LLMs", "RAG"]);
  assert.match(out.answer, /RAG/);
});
