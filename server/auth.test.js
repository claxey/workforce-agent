import test from "node:test";
import assert from "node:assert/strict";
import { requireAuth, createSession, isAllowed } from "./auth.js";

const call = (headers) => {
  const out = {};
  const res = { status: (c) => ((out.code = c), res), json: () => {} };
  requireAuth({ headers }, res, () => (out.passed = true));
  return out;
};

test("requests without a valid session are rejected", () => {
  assert.equal(call({}).code, 401);
  assert.equal(call({ cookie: "session=fake" }).code, 401);
});
test("a valid session passes", () => assert.ok(call({ cookie: `session=${createSession("calxxey")}` }).passed));
test("only allowlisted users get in", () => {
  process.env.ALLOWED_USERS = "calxxey";
  assert.ok(isAllowed("Calxxey"));
  assert.ok(!isAllowed("someone"));
});
