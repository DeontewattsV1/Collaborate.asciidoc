import { createHash } from "node:crypto";

// Guild workflow: claims, tasks, reviews, emergency pause and a hash-chained
// audit view, ported from the "Dev Guild iOS" concept and adapted to the real
// stack. Nothing here has its own table: every action is appended to the room
// transcript as a `card` message (body.card) through lib/store.js, so it is
// durable in Supabase Postgres (or the local file store) and visible in chat.
// The current state is always derived by folding the transcript in order.

export const GENESIS = "0".repeat(64);
export const CLAIM_MODES = ["write", "read"];
export const TASK_STATUSES = ["queued", "active", "blocked", "review", "done", "paused"];
export const OP_TYPES = ["claim", "release", "task", "task_status", "review", "revision", "approve", "reject", "pause"];
// Ops an invited participant (person or external agent) may record. Approval,
// rejection and the emergency pause stay with the owner.
export const MEMBER_OPS = new Set(["claim", "release", "task", "task_status", "review", "revision"]);

const PATH_RE = /^[A-Za-z0-9._\-/]{1,200}$/;
const ID_RE = /^[a-z0-9][a-z0-9_-]{0,63}$/i;
const REV_RE = /^[A-Za-z0-9._\-]{1,64}$/;

export class WorkflowError extends Error {
  constructor(status, message) {
    super(message);
    this.name = "WorkflowError";
    this.status = status;
  }
}

function bad(message) {
  return new WorkflowError(400, message);
}

function cleanText(value, max) {
  return String(value == null ? "" : value).replace(/[\u0000-\u001f\u007f]+/g, " ").trim().slice(0, max);
}

function cleanPath(value) {
  const path = cleanText(value, 200).replace(/^\/+/, "");
  if (!PATH_RE.test(path) || path.split("/").includes("..")) throw bad("path must be a repo-relative file or folder path");
  return path;
}

function cleanId(value, field) {
  const id = cleanText(value, 64);
  if (!ID_RE.test(id)) throw bad(`${field} is required`);
  return id.toLowerCase();
}

function cleanRev(value) {
  const rev = cleanText(value, 64);
  if (!REV_RE.test(rev)) throw bad("revision must be a commit SHA or short label");
  return rev;
}

function newId(prefix, rand = Math.random) {
  return `${prefix}_${Date.now().toString(36)}${rand().toString(36).slice(2, 6)}`;
}

// normalizeOp validates one client request and returns the card that will be
// stored. It never trusts client-sent ids for new objects.
export function normalizeOp(input, { rand } = {}) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw bad("op must be an object");
  const type = String(input.op || input.type || "");
  if (!OP_TYPES.includes(type)) throw bad("unknown op");
  switch (type) {
    case "claim": {
      const mode = CLAIM_MODES.includes(input.mode) ? input.mode : "write";
      return { type, path: cleanPath(input.path), mode, agent: cleanId(input.agent, "agent"), intent: cleanText(input.intent, 280) };
    }
    case "release":
      return { type, path: cleanPath(input.path), agent: cleanId(input.agent, "agent") };
    case "task": {
      const title = cleanText(input.title, 140);
      if (!title) throw bad("task title is required");
      const card = { type, taskId: newId("t", rand), title, detail: cleanText(input.detail, 600), agent: cleanId(input.agent, "agent") };
      if (input.path) card.path = cleanPath(input.path);
      return card;
    }
    case "task_status": {
      if (!TASK_STATUSES.includes(input.status)) throw bad("unknown task status");
      return { type, taskId: cleanText(input.taskId, 80) || (() => { throw bad("taskId is required"); })(), status: input.status };
    }
    case "review": {
      const title = cleanText(input.title, 140);
      if (!title) throw bad("review title is required");
      return {
        type,
        reviewId: newId("r", rand),
        title,
        path: input.path ? cleanPath(input.path) : "",
        revision: cleanRev(input.revision),
        author: cleanId(input.author, "author"),
        reviewer: input.reviewer ? cleanId(input.reviewer, "reviewer") : "owner",
      };
    }
    case "revision":
      return { type, reviewId: cleanText(input.reviewId, 80), revision: cleanRev(input.revision) };
    case "approve":
      return { type, reviewId: cleanText(input.reviewId, 80), revision: cleanRev(input.revision) };
    case "reject":
      return { type, reviewId: cleanText(input.reviewId, 80), revision: cleanRev(input.revision), note: cleanText(input.note, 280) };
    case "pause":
      return { type, on: input.on === true || input.on === "true" };
    default:
      throw bad("unknown op");
  }
}

// summarize is the chat line stored with each card (the transcript stays
// readable without the app UI).
export function summarize(card, actor = "owner") {
  switch (card.type) {
    case "claim": return `Claimed ${card.path} (${card.mode}) for @${card.agent}${card.intent ? ` — ${card.intent}` : ""}`;
    case "release": return `Released ${card.path} from @${card.agent}`;
    case "task": return `Task for @${card.agent}: ${card.title}`;
    case "task_status": return `Task ${card.taskId} → ${card.status}`;
    case "review": return `Review requested: ${card.title} at ${card.revision} (@${card.author} → @${card.reviewer})`;
    case "revision": return `New revision ${card.revision} for review ${card.reviewId}`;
    case "approve": return `@${actor} approved revision ${card.revision}. Approval does not merge.`;
    case "reject": return `@${actor} rejected revision ${card.revision}${card.note ? `: ${card.note}` : ""}`;
    case "pause": return card.on ? "Emergency pause ON. New workflow actions are held." : "Emergency pause OFF.";
    default: return "Workflow update";
  }
}

// deriveWorkflow folds the transcript (oldest first) into the current state.
export function deriveWorkflow(messages = []) {
  const claims = new Map(); // key path|agent
  const tasks = new Map();
  const reviews = new Map();
  let paused = false;
  let pausedAt = null;
  for (const m of messages) {
    if (!m) continue;
    const at = m.time || null;
    // Agent-created task cards from lib/tools.js (no body.card).
    if (m.kind === "card" && !m.card && m.task) {
      tasks.set(m.id, { id: m.id, title: m.task, detail: m.text || "", agent: m.assignee || "", status: m.card_status || "queued", at, from: m.from });
      continue;
    }
    const card = m.card;
    if (!card || typeof card !== "object") continue;
    if (card.type === "pause") {
      paused = !!card.on;
      pausedAt = paused ? at : null;
      continue;
    }
    switch (card.type) {
      case "claim":
        claims.set(`${card.path}|${card.agent}`, { id: m.id, path: card.path, agent: card.agent, mode: card.mode, intent: card.intent || "", status: "held", at, by: m.from });
        break;
      case "release": {
        const c = claims.get(`${card.path}|${card.agent}`);
        if (c) claims.set(`${card.path}|${card.agent}`, { ...c, status: "released", releasedAt: at });
        break;
      }
      case "task":
        tasks.set(card.taskId, { id: card.taskId, title: card.title, detail: card.detail || "", agent: card.agent, path: card.path || "", status: "queued", at, from: m.from });
        break;
      case "task_status": {
        const t = tasks.get(card.taskId);
        if (t) tasks.set(card.taskId, { ...t, status: card.status, updatedAt: at });
        break;
      }
      case "review":
        reviews.set(card.reviewId, {
          id: card.reviewId, title: card.title, path: card.path || "", author: card.author, reviewer: card.reviewer,
          baseRevision: card.revision, currentRevision: card.revision, approvedRevision: null, status: "pending", note: "", at,
          history: [{ revision: card.revision, event: "requested", at }],
        });
        break;
      case "revision": {
        const r = reviews.get(card.reviewId);
        if (!r) break;
        const next = { ...r, currentRevision: card.revision, history: [...r.history, { revision: card.revision, event: "revision", at }] };
        // An approval binds to one revision; any new revision voids it.
        if (r.status === "approved" && r.approvedRevision !== card.revision) next.status = "invalidated";
        else if (r.status === "rejected") next.status = "pending";
        reviews.set(card.reviewId, next);
        break;
      }
      case "approve": {
        const r = reviews.get(card.reviewId);
        if (!r || r.currentRevision !== card.revision) break; // stale approval: ignored
        reviews.set(card.reviewId, { ...r, status: "approved", approvedRevision: card.revision, history: [...r.history, { revision: card.revision, event: "approved", at }] });
        break;
      }
      case "reject": {
        const r = reviews.get(card.reviewId);
        if (!r || r.currentRevision !== card.revision) break;
        reviews.set(card.reviewId, { ...r, status: "rejected", note: card.note || "", history: [...r.history, { revision: card.revision, event: "rejected", at }] });
        break;
      }
      default:
        break;
    }
  }
  const claimList = Array.from(claims.values());
  return {
    paused,
    pausedAt,
    claims: claimList,
    conflicts: conflicts(claimList),
    tasks: Array.from(tasks.values()),
    reviews: Array.from(reviews.values()),
  };
}

// conflicts lists paths held for write by more than one agent.
export function conflicts(claims = []) {
  const map = new Map();
  for (const c of claims) {
    if (c.mode !== "write" || c.status !== "held") continue;
    const list = map.get(c.path) || [];
    list.push(c);
    map.set(c.path, list);
  }
  return Array.from(map.entries()).filter(([, list]) => list.length > 1).map(([path, list]) => ({ path, agents: list.map((c) => c.agent) }));
}

export function reviewBound(review) {
  return !!review && review.status === "approved" && review.approvedRevision === review.currentRevision;
}

// island is the one-line status shown at the top of the app (the concept's
// "dynamic island"). Priority: pause > overlap > review > void > quiet.
export function island(state) {
  if (state.paused) return { title: "Paused", detail: "Held", body: "Emergency pause is on. New workflow actions are held.", app: "runtime", tone: "orange" };
  if (state.conflicts.length) {
    const c = state.conflicts[0];
    return { title: "Overlap", detail: c.path.split("/").pop(), body: `More than one write wants ${c.path}. Release one claim.`, app: "claims", tone: "orange" };
  }
  const pending = state.reviews.find((r) => r.status === "pending");
  if (pending) return { title: "Review", detail: pending.currentRevision, body: `Revision ${pending.currentRevision} is waiting. Approving it will not merge.`, app: "reviews", tone: "blue" };
  const voided = state.reviews.find((r) => r.status === "invalidated");
  if (voided) return { title: "Void", detail: voided.currentRevision, body: `Approval of ${voided.approvedRevision} does not match ${voided.currentRevision}.`, app: "reviews", tone: "red" };
  const active = state.tasks.filter((t) => t.status === "active").length;
  if (active) return { title: "Tasks", detail: `${active} active`, body: `${active} task${active === 1 ? "" : "s"} in progress.`, app: "tasks", tone: "green" };
  return { title: "Guild", detail: "Quiet", body: "No conflict or review is waiting.", app: "home", tone: "gray" };
}

// assertAllowed enforces who may record what, plus the emergency pause and
// the review binding rules, before anything is written.
export function assertAllowed(card, { role, state }) {
  if (role === "demo") throw new WorkflowError(403, "workflow actions are disabled in the public demo");
  const isOwner = role === "owner";
  if (!isOwner && !MEMBER_OPS.has(card.type)) throw new WorkflowError(403, "only the owner can do that");
  if (state.paused && card.type !== "pause") throw new WorkflowError(423, "emergency pause is on");
  if (card.type === "pause" && state.paused === card.on) throw new WorkflowError(409, card.on ? "already paused" : "not paused");
  if (card.type === "release" && !state.claims.some((c) => c.path === card.path && c.agent === card.agent && c.status === "held")) {
    throw new WorkflowError(404, "no held claim for that path and agent");
  }
  if (card.type === "task_status" && !state.tasks.some((t) => t.id === card.taskId)) throw new WorkflowError(404, "unknown task");
  if (["revision", "approve", "reject"].includes(card.type)) {
    const r = state.reviews.find((x) => x.id === card.reviewId);
    if (!r) throw new WorkflowError(404, "unknown review");
    if ((card.type === "approve" || card.type === "reject") && r.currentRevision !== card.revision) {
      throw new WorkflowError(409, `revision ${card.revision} is not current (${r.currentRevision})`);
    }
    if (card.type === "revision" && r.currentRevision === card.revision) throw new WorkflowError(409, "that revision is already current");
  }
}

function sha256(text) {
  return createHash("sha256").update(text).digest("hex");
}

export function auditPayload(m) {
  return [m.id, m.from, m.kind, m.time, String(m.text || m.task || ""), m.card ? JSON.stringify(m.card) : ""].join("|");
}

// auditChain recomputes a SHA-256 chain over the stored transcript. It is a
// tamper-evidence view of what the store returns now (the agentterm signed
// log on Fly is the authoritative one at /api/verify).
export function auditChain(messages = [], { limit = 200 } = {}) {
  let prev = GENESIS;
  const events = [];
  for (const m of messages) {
    if (!m || !m.id) continue;
    const payload = auditPayload(m);
    const hash = sha256(`${prev}\n${payload}`);
    events.push({ id: m.id, seq: m.seq, from: m.from, kind: m.card ? `card:${m.card.type}` : m.kind, title: String(m.text || m.task || "").slice(0, 140), at: m.time, prev, hash, payload });
    prev = hash;
  }
  return { head: prev, count: events.length, events: events.slice(-limit) };
}

export function verifyChain(events = [], start = GENESIS) {
  let prev = start;
  for (let i = 0; i < events.length; i++) {
    const e = events[i];
    if (e.prev !== prev || e.hash !== sha256(`${prev}\n${e.payload}`)) return { ok: false, index: i };
    prev = e.hash;
  }
  return { ok: true, index: -1 };
}

// filesFrom lists every attachment name posted in a thread, newest first.
export function filesFrom(messages = []) {
  const out = [];
  for (const m of messages) {
    for (const name of m && Array.isArray(m.files) ? m.files : []) out.push({ name: String(name), from: m.from, sender: m.name || m.from, at: m.time, messageId: m.id });
  }
  return out.reverse();
}
