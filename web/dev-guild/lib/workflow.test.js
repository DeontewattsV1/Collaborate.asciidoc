import test from "node:test";
import assert from "node:assert/strict";
import {
  assertAllowed, auditChain, conflicts, deriveWorkflow, filesFrom, island, normalizeOp, reviewBound, summarize, verifyChain, WorkflowError,
} from "./workflow.js";

let n = 0;
const msg = (card, extra = {}) => ({ id: `m${++n}`, seq: n, from: "owner", kind: "card", time: `2026-11-30T09:00:${String(n).padStart(2, "0")}Z`, text: summarize(card), card, ...extra });
const fixedRand = () => 0.123456;

test("normalizeOp validates and cleans input", () => {
  const c = normalizeOp({ op: "claim", path: "/internal/auth/session.go", agent: "Codex", mode: "write", intent: "fix\nsessions" });
  assert.deepEqual(c, { type: "claim", path: "internal/auth/session.go", mode: "write", agent: "codex", intent: "fix sessions" });
  assert.throws(() => normalizeOp({ op: "claim", path: "../etc/passwd", agent: "x" }), WorkflowError);
  assert.throws(() => normalizeOp({ op: "claim", path: "a b", agent: "x" }), /path/);
  assert.throws(() => normalizeOp({ op: "nope" }), /unknown op/);
  assert.throws(() => normalizeOp({ op: "task", title: "", agent: "x" }), /title/);
  assert.throws(() => normalizeOp({ op: "task_status", taskId: "t1", status: "weird" }), /status/);
  assert.throws(() => normalizeOp({ op: "review", title: "x", revision: "bad rev!", author: "codex" }), /revision/);
  const t = normalizeOp({ op: "task", title: "Fix auth", agent: "claude", taskId: "evil" }, { rand: fixedRand });
  assert.notEqual(t.taskId, "evil");
  assert.equal(normalizeOp({ op: "pause", on: true }).on, true);
});

test("claims fold into held/released and detect write overlap", () => {
  const msgs = [
    msg({ type: "claim", path: "a.go", mode: "write", agent: "codex" }),
    msg({ type: "claim", path: "a.go", mode: "write", agent: "claude" }),
    msg({ type: "claim", path: "a.go", mode: "read", agent: "gemini" }),
  ];
  let s = deriveWorkflow(msgs);
  assert.equal(s.claims.length, 3);
  assert.deepEqual(s.conflicts, [{ path: "a.go", agents: ["codex", "claude"] }]);
  assert.equal(island(s).title, "Overlap");
  msgs.push(msg({ type: "release", path: "a.go", agent: "claude" }));
  s = deriveWorkflow(msgs);
  assert.deepEqual(s.conflicts, []);
  assert.equal(s.claims.find((c) => c.agent === "claude").status, "released");
  assert.deepEqual(conflicts([]), []);
});

test("tasks include agent tool cards and status updates", () => {
  const t = { type: "task", taskId: "t_1", title: "Write tests", agent: "codex" };
  const s = deriveWorkflow([
    { id: "x1", kind: "card", task: "Old tool task", assignee: "tay", card_status: "active" },
    msg(t),
    msg({ type: "task_status", taskId: "t_1", status: "done" }),
    msg({ type: "task_status", taskId: "missing", status: "done" }),
  ]);
  assert.equal(s.tasks.length, 2);
  assert.equal(s.tasks.find((x) => x.id === "t_1").status, "done");
  assert.equal(s.tasks.find((x) => x.id === "x1").agent, "tay");
});

test("approval binds to one revision and a new revision voids it", () => {
  const msgs = [msg({ type: "review", reviewId: "r_1", title: "Fix auth", path: "a.go", revision: "7f3a1c", author: "codex", reviewer: "owner" })];
  let s = deriveWorkflow(msgs);
  assert.equal(island(s).title, "Review");
  msgs.push(msg({ type: "approve", reviewId: "r_1", revision: "0000" })); // stale: ignored
  assert.equal(deriveWorkflow(msgs).reviews[0].status, "pending");
  msgs.push(msg({ type: "approve", reviewId: "r_1", revision: "7f3a1c" }));
  s = deriveWorkflow(msgs);
  assert.equal(s.reviews[0].status, "approved");
  assert.equal(reviewBound(s.reviews[0]), true);
  msgs.push(msg({ type: "revision", reviewId: "r_1", revision: "c91e40" }));
  s = deriveWorkflow(msgs);
  assert.equal(s.reviews[0].status, "invalidated");
  assert.equal(reviewBound(s.reviews[0]), false);
  assert.equal(island(s).title, "Void");
});

test("assertAllowed enforces roles, pause and current revision", () => {
  const base = deriveWorkflow([msg({ type: "review", reviewId: "r_1", title: "x", revision: "aaa", author: "codex", reviewer: "owner" })]);
  assert.throws(() => assertAllowed({ type: "claim", path: "a", agent: "x", mode: "write" }, { role: "demo", state: base }), /demo/);
  assert.throws(() => assertAllowed({ type: "approve", reviewId: "r_1", revision: "aaa" }, { role: "invite", state: base }), /owner/);
  assert.throws(() => assertAllowed({ type: "approve", reviewId: "r_1", revision: "bbb" }, { role: "owner", state: base }), /not current/);
  assert.doesNotThrow(() => assertAllowed({ type: "approve", reviewId: "r_1", revision: "aaa" }, { role: "owner", state: base }));
  assert.doesNotThrow(() => assertAllowed({ type: "claim", path: "a", agent: "x", mode: "write" }, { role: "invite", state: base }));
  assert.throws(() => assertAllowed({ type: "release", path: "a", agent: "x" }, { role: "owner", state: base }), /no held claim/);
  const paused = { ...base, paused: true };
  assert.throws(() => assertAllowed({ type: "claim", path: "a", agent: "x", mode: "write" }, { role: "owner", state: paused }), (e) => e.status === 423);
  assert.doesNotThrow(() => assertAllowed({ type: "pause", on: false }, { role: "owner", state: paused }));
  assert.throws(() => assertAllowed({ type: "pause", on: true }, { role: "owner", state: paused }), /already paused/);
  assert.throws(() => assertAllowed({ type: "pause", on: true }, { role: "invite", state: base }), /owner/);
});

test("pause folds and drives the island", () => {
  const s = deriveWorkflow([msg({ type: "pause", on: true })]);
  assert.equal(s.paused, true);
  assert.equal(island(s).title, "Paused");
  assert.equal(deriveWorkflow([msg({ type: "pause", on: true }), msg({ type: "pause", on: false })]).paused, false);
  assert.equal(island(deriveWorkflow([])).title, "Guild");
});

test("audit chain verifies and detects tampering", () => {
  const msgs = [{ id: "a", from: "owner", kind: "owner", time: "t1", text: "hi" }, msg({ type: "pause", on: true }), { id: "c", from: "claude", kind: "agent", time: "t3", text: "ok" }];
  const chain = auditChain(msgs);
  assert.equal(chain.count, 3);
  assert.equal(chain.head, chain.events[2].hash);
  assert.deepEqual(verifyChain(chain.events), { ok: true, index: -1 });
  const tampered = chain.events.map((e) => ({ ...e }));
  tampered[1].payload = tampered[1].payload.replace("true", "false");
  assert.equal(verifyChain(tampered).ok, false);
  assert.equal(verifyChain(tampered).index, 1);
  const tail = auditChain(msgs, { limit: 2 });
  assert.equal(tail.events.length, 2);
  assert.equal(verifyChain(tail.events, tail.events[0].prev).ok, true);
});

test("filesFrom lists attachments newest first", () => {
  const files = filesFrom([{ id: "1", from: "owner", time: "t1", files: ["a.png"] }, { id: "2", from: "claude", name: "Claude", time: "t2", files: ["b.pdf", "c.png"] }, { id: "3" }]);
  assert.deepEqual(files.map((f) => f.name), ["c.png", "b.pdf", "a.png"]);
  assert.equal(files[0].sender, "Claude");
});
