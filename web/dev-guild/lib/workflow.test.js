import test from "node:test";
import assert from "node:assert/strict";
import {
  activity, assertAllowed, auditChain, conflicts, deriveWorkflow, filesFrom, island, normalizeOp, reviewBound, summarize, verifyChain, WorkflowError,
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
  assert.equal(island(s).title, "Approval void");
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

const owner = (card, state) => assertAllowed(card, { role: "owner", state });
const ctl = (c) => msg({ type: "control", ...c });

test("control cards fold into shared state and default to online/hybrid", () => {
  assert.deepEqual(deriveWorkflow([]).control, { network: "online", agentAccess: true, runtime: "hybrid", readOnly: false });
  const s = deriveWorkflow([ctl({ network: "offline" }), ctl({ runtime: "cloud", readOnly: true })]);
  assert.deepEqual(s.control, { network: "offline", agentAccess: true, runtime: "cloud", readOnly: true });
  assert.equal(island(s).title, "Offline");
  assert.throws(() => normalizeOp({ op: "control" }), /nothing to change/);
  assert.throws(() => normalizeOp({ op: "control", runtime: "mars" }), /runtime/);
  assert.throws(() => assertAllowed({ type: "control", network: "offline" }, { role: "invite", state: deriveWorkflow([]) }), /owner/);
});

test("offline blocks every workflow transition but not the controls, and says simulated", () => {
  const s = deriveWorkflow([
    ctl({ network: "offline" }),
  ]);
  for (const card of [
    { type: "claim", path: "a.go", mode: "write", agent: "codex" },
    { type: "task", taskId: "t", title: "x", agent: "codex" },
    { type: "review", reviewId: "r", title: "x", revision: "r1", author: "codex" },
  ]) assert.throws(() => owner(card, s), (e) => e.status === 423 && /offline \(simulated\)/.test(e.message));
  assert.doesNotThrow(() => owner({ type: "control", network: "online" }, s));
  assert.doesNotThrow(() => owner({ type: "pause", on: true }, s));
});

test("approval is blocked offline and in read-only, and stays revision bound", () => {
  const base = [msg({ type: "review", reviewId: "r_9", title: "Fix", path: "a.go", revision: "r42", author: "codex", reviewer: "owner" })];
  const approve = { type: "approve", reviewId: "r_9", revision: "r42" };
  assert.doesNotThrow(() => owner(approve, deriveWorkflow(base)));
  assert.throws(() => owner(approve, deriveWorkflow([...base, ctl({ network: "offline" })])), /offline/);
  assert.throws(() => owner(approve, deriveWorkflow([...base, ctl({ readOnly: true })])), /read-only/);
  const revised = deriveWorkflow([...base, msg({ type: "approve", reviewId: "r_9", revision: "r42" }), msg({ type: "revision", reviewId: "r_9", revision: "r43" })]);
  assert.equal(revised.reviews[0].status, "invalidated");
  assert.throws(() => owner({ type: "approve", reviewId: "r_9", revision: "r42" }, revised), /not current/);
});

test("agent access off and local runtime gate agent execution only", () => {
  const off = deriveWorkflow([ctl({ agentAccess: false })]);
  assert.throws(() => owner({ type: "claim", path: "a.go", mode: "write", agent: "codex" }, off), /agent access is off/);
  assert.throws(() => owner({ type: "task", taskId: "t", title: "x", agent: "codex" }, off), /agent access is off/);
  const local = deriveWorkflow([ctl({ runtime: "local" }), msg({ type: "claim", path: "a.go", mode: "write", agent: "codex" })]);
  assert.doesNotThrow(() => owner({ type: "claim", path: "b.go", mode: "write", agent: "codex" }, local), "claims are local");
  assert.throws(() => owner({ type: "task", taskId: "t", title: "x", agent: "codex" }, local), /local runtime/);
  assert.throws(() => owner({ type: "handoff", path: "a.go", from: "codex", to: "claude" }, local), /local runtime/);
  assert.doesNotThrow(() => owner({ type: "release", path: "a.go", agent: "codex" }, local), "a claim can always be released");
});

test("handoff requires explicit acceptance before ownership transfers", () => {
  const msgs = [
    msg({ type: "claim", path: "auth.go", mode: "write", agent: "codex" }),
  ];
  const before = deriveWorkflow(msgs);
  assert.throws(() => owner({ type: "handoff", path: "auth.go", from: "gemini", to: "claude" }, before), /no write claim/);
  assert.throws(() => normalizeOp({ op: "handoff", path: "a.go", from: "x", to: "x" }), /different/);

  const req = normalizeOp({ op: "handoff", path: "auth.go", from: "codex", to: "gemini", intent: "review it" }, { rand: fixedRand });
  owner(req, before);
  const pendingState = deriveWorkflow([...msgs, msg(req)]);
  assert.equal(pendingState.handoffs.length, 1);
  assert.equal(pendingState.handoffs[0].status, "pending");
  assert.equal(pendingState.claims.find((c) => c.agent === "codex").status, "held", "sender keeps lock until accepted");
  assert.equal(pendingState.claims.find((c) => c.agent === "gemini"), undefined, "recipient does not own it yet");
  assert.equal(island(pendingState).title, "Handoff");

  // Unauthorized third party cannot accept another agent's handoff.
  assert.throws(
    () => assertAllowed({ type: "accept_handoff", handoffId: req.handoffId }, { role: "invite", actor: "claude", state: pendingState }),
    (e) => e.status === 403,
  );

  // Declining leaves sender in possession and closes the handoff.
  const decl = normalizeOp({ op: "decline_handoff", handoffId: req.handoffId, note: "busy" });
  const declinedState = deriveWorkflow([...msgs, msg(req), msg(decl)]);
  assert.equal(declinedState.handoffs[0].status, "declined");
  assert.equal(declinedState.claims.find((c) => c.agent === "codex").status, "held");

  // Accepting as the target transfers exclusive ownership.
  const accept = normalizeOp({ op: "accept_handoff", handoffId: req.handoffId });
  assertAllowed(accept, { role: "invite", actor: "gemini", state: pendingState });
  const acceptedState = deriveWorkflow([...msgs, msg(req), msg(accept)]);
  assert.deepEqual(acceptedState.conflicts, []);
  assert.equal(acceptedState.claims.find((c) => c.agent === "codex").status, "released");
  assert.equal(acceptedState.claims.find((c) => c.agent === "gemini").status, "held");
  assert.equal(acceptedState.claims.find((c) => c.agent === "gemini").handedFrom, "codex");
});

test("hierarchical write claims detect parent/child overlap and enforce exclusive ownership", async () => {
  const { pathsOverlap, normalizeClaimPath } = await import("./workflow.js");
  assert.equal(normalizeClaimPath("./src//auth/"), "src/auth");
  assert.equal(pathsOverlap("src/auth", "src/auth/session.js"), true);
  assert.equal(pathsOverlap("src/auth/session.js", "src/auth"), true);
  assert.equal(pathsOverlap("src/auth", "src/authz/session.js"), false);
  assert.equal(pathsOverlap("src/ui/Login.js", "src/auth/session.js"), false);

  // Historical transcript with parent/child write claims is flagged as a conflict.
  const hist = deriveWorkflow([
    msg({ type: "claim", path: "src/auth", mode: "write", agent: "codex" }),
    msg({ type: "claim", path: "src/auth/session.js", mode: "write", agent: "claude" }),
  ]);
  assert.deepEqual(hist.conflicts, [{ path: "src/auth/session.js", agents: ["codex", "claude"] }]);

  // Live guard enforces exclusive ownership (409) in both parent->child and child->parent orders.
  const parentHeld = deriveWorkflow([msg({ type: "claim", path: "src/auth", mode: "write", agent: "codex" })]);
  assert.throws(
    () => owner({ type: "claim", path: "src/auth/session.js", mode: "write", agent: "claude" }, parentHeld),
    (e) => e.status === 409 && /overlaps/.test(e.message),
  );
  const childHeld = deriveWorkflow([msg({ type: "claim", path: "src/auth/session.js", mode: "write", agent: "claude" })]);
  assert.throws(
    () => owner({ type: "claim", path: "src/auth", mode: "write", agent: "codex" }, childHeld),
    (e) => e.status === 409 && /overlaps/.test(e.message),
  );
  // Read claim and unrelated write claim remain allowed.
  assert.doesNotThrow(() => owner({ type: "claim", path: "src/auth/session.js", mode: "read", agent: "gemini" }, parentHeld));
  assert.doesNotThrow(() => owner({ type: "claim", path: "src/authz/policy.js", mode: "write", agent: "claude" }, parentHeld));
});

test("idempotencyKey deduplicates retried tasks and expectedSeq/expectedRevision reject stale changes", () => {
  const t1 = normalizeOp({ op: "task", title: "Rotate token", agent: "codex", idempotencyKey: "req-123" }, { rand: fixedRand });
  const t2 = normalizeOp({ op: "task", title: "Rotate token", agent: "codex", idempotencyKey: "req-123" }, { rand: () => 0.987654 });
  const s = deriveWorkflow([msg(t1), msg(t2)]);
  assert.equal(s.tasks.length, 1, "retry with same idempotencyKey must not duplicate task");
  assert.ok(s.idempotencyKeys.includes("req-123"));

  assert.throws(
    () => assertAllowed({ type: "claim", path: "a.go", mode: "write", agent: "codex", expectedSeq: 1 }, { role: "owner", state: s, headSeq: 5 }),
    (e) => e.status === 409 && /stale state/.test(e.message),
  );
  const revState = deriveWorkflow([msg({ type: "review", reviewId: "r_stale", title: "Rev", revision: "rev2", author: "codex", reviewer: "owner" })]);
  const upd = normalizeOp({ op: "revision", reviewId: "r_stale", revision: "rev3", expectedRevision: "rev1" });
  assert.throws(() => owner(upd, revState), (e) => e.status === 409 && /stale revision/.test(e.message));
});

test("handoff at message 1001 is preserved across paginated store reads", async () => {
  const { collectAllPages } = await import("./store.js");
  const all = [];
  all.push({ seq: 1, id: "m1", from: "owner", kind: "card", time: "2026-12-01T00:00:00Z", card: { type: "claim", path: "src/app.js", mode: "write", agent: "codex" } });
  for (let i = 2; i <= 1000; i += 1) {
    all.push({ seq: i, id: `m${i}`, from: "codex", kind: "agent", time: "2026-12-01T00:00:00Z", text: `chat ${i}` });
  }
  const hid = "h_1001";
  all.push({ seq: 1001, id: "m1001", from: "owner", kind: "card", time: "2026-12-01T00:01:00Z", card: { type: "handoff", handoffId: hid, path: "src/app.js", from: "codex", to: "gemini" } });
  all.push({ seq: 1002, id: "m1002", from: "gemini", kind: "card", time: "2026-12-01T00:01:05Z", card: { type: "accept_handoff", handoffId: hid } });

  const loaded = await collectAllPages(
    async ({ after, limit }) => all.filter((m) => m.seq > after).slice(0, limit),
    { after: 0, pageSize: 1000 },
  );
  assert.equal(loaded.length, 1002);
  const state = deriveWorkflow(loaded);
  assert.equal(state.claims.find((c) => c.agent === "codex").status, "released");
  assert.equal(state.claims.find((c) => c.agent === "gemini").status, "held");
});

test("activity reflects shared state and labels build progress as simulated", () => {
  const s = deriveWorkflow([
    msg({ type: "claim", path: "a.go", mode: "write", agent: "codex" }),
    msg({ type: "claim", path: "a.go", mode: "write", agent: "claude" }),
    msg({ type: "task", taskId: "t_1", title: "Fix auth", agent: "codex" }),
    msg({ type: "task_status", taskId: "t_1", status: "active" }),
    msg({ type: "review", reviewId: "r_1", title: "PR", revision: "r1", author: "codex", reviewer: "owner" }),
  ]);
  const kinds = activity(s).map((a) => a.kind);
  for (const k of ["execution", "conflict", "build", "review", "approval", "runtime"]) assert.ok(kinds.includes(k), k);
  assert.match(activity(s).find((a) => a.kind === "build").detail, /simulated/);
});

test("executionHold stops agents for pause, offline, read-only, agent access off and local runtime", async () => {
  const { executionHold, DEFAULT_CONTROL } = await import("./workflow.js");
  const base = { paused: false, control: { ...DEFAULT_CONTROL } };
  assert.equal(executionHold(base), "");
  assert.match(executionHold({ ...base, paused: true }), /pause/i);
  assert.match(executionHold({ ...base, control: { ...DEFAULT_CONTROL, network: "offline" } }), /offline/i);
  assert.match(executionHold({ ...base, control: { ...DEFAULT_CONTROL, readOnly: true } }), /read-only/i);
  assert.match(executionHold({ ...base, control: { ...DEFAULT_CONTROL, agentAccess: false } }), /agent access/i);
  assert.match(executionHold({ ...base, control: { ...DEFAULT_CONTROL, runtime: "local" } }), /local/i);
});
