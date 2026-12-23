import { normalizeClaimPath, pathsOverlap } from "./workflow.js";

// Client-side workflow sandbox for the public demo. Changes stay in
// localStorage and never call POST /api/guild/workflow, so owner/DB state
// cannot be mutated from GUILD_DEMO=1.

export const DEMO_WORKFLOW_KEY = "devguild_demo_workflow_v1";

const DEFAULT_CONTROL = { network: "online", agentAccess: true, runtime: "hybrid", readOnly: false };

function nowIso() {
  return new Date().toISOString();
}

function newId(prefix) {
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

export function emptyDemoMessages() {
  return [];
}

export function foldDemoWorkflow(messages = []) {
  const claims = new Map();
  const handoffs = new Map();
  const tasks = new Map();
  const reviews = new Map();
  let paused = false;
  let pausedAt = null;
  let control = { ...DEFAULT_CONTROL };
  const files = [];
  for (const m of messages) {
    if (!m) continue;
    const at = m.time || null;
    if (Array.isArray(m.files)) {
      for (const name of m.files) files.push({ name: String(name), from: m.from, sender: m.name || m.from, at, messageId: m.id });
    }
    const card = m.card;
    if (!card || typeof card !== "object") continue;
    if (card.type === "pause") {
      paused = !!card.on;
      pausedAt = paused ? at : null;
      continue;
    }
    if (card.type === "control") {
      const next = { ...control };
      for (const key of ["network", "runtime", "agentAccess", "readOnly"]) if (card[key] !== undefined) next[key] = card[key];
      control = next;
      continue;
    }
    if (card.type === "claim") {
      const p = normalizeClaimPath(card.path);
      claims.set(`${p}|${card.agent}`, { id: m.id, path: p, agent: card.agent, mode: card.mode || "write", intent: card.intent || "", status: "held", at, by: m.from });
    }
    if (card.type === "handoff") {
      const p = normalizeClaimPath(card.path);
      const hid = card.handoffId || m.id;
      handoffs.set(hid, { id: hid, path: p, from: card.from, to: card.to, intent: card.intent || "", status: "pending", at, by: m.from });
    }
    if (card.type === "accept_handoff" && handoffs.has(card.handoffId)) {
      const h = handoffs.get(card.handoffId);
      const prev = claims.get(`${h.path}|${h.from}`);
      if (h.status === "pending" && prev && prev.status === "held" && prev.mode === "write") {
        handoffs.set(h.id, { ...h, status: "accepted", acceptedAt: at });
        claims.set(`${h.path}|${h.from}`, { ...prev, status: "released", releasedAt: at, handedTo: h.to });
        claims.set(`${h.path}|${h.to}`, { id: m.id, path: h.path, agent: h.to, mode: "write", intent: h.intent || `Handoff from @${h.from}`, status: "held", at, by: m.from, handedFrom: h.from });
      }
    }
    if (card.type === "decline_handoff" && handoffs.has(card.handoffId)) {
      const h = handoffs.get(card.handoffId);
      if (h.status === "pending") handoffs.set(h.id, { ...h, status: "declined", declinedAt: at });
    }
    if (card.type === "release") {
      const p = normalizeClaimPath(card.path);
      const c = claims.get(`${p}|${card.agent}`);
      if (c) claims.set(`${p}|${card.agent}`, { ...c, status: "released", releasedAt: at });
    }
    if (card.type === "task") {
      tasks.set(card.taskId, { id: card.taskId, title: card.title, detail: card.detail || "", agent: card.agent, path: card.path || "", status: "queued", at, from: m.from });
    }
    if (card.type === "task_status" && tasks.has(card.taskId)) {
      tasks.set(card.taskId, { ...tasks.get(card.taskId), status: card.status });
    }
    if (card.type === "review") {
      reviews.set(card.reviewId, {
        id: card.reviewId, title: card.title, author: card.author, reviewer: "owner", path: card.path || "",
        currentRevision: card.revision, status: "pending", history: [{ revision: card.revision, event: "requested", at }],
      });
    }
    if (card.type === "revision" && reviews.has(card.reviewId)) {
      const r = reviews.get(card.reviewId);
      reviews.set(card.reviewId, { ...r, currentRevision: card.revision, status: "pending", approvedRevision: "", history: [...r.history, { revision: card.revision, event: "revision", at }] });
    }
    if ((card.type === "approve" || card.type === "reject") && reviews.has(card.reviewId)) {
      const r = reviews.get(card.reviewId);
      if (r.currentRevision === card.revision) {
        reviews.set(card.reviewId, { ...r, status: card.type === "approve" ? "approved" : "rejected", approvedRevision: card.type === "approve" ? card.revision : r.approvedRevision, history: [...r.history, { revision: card.revision, event: card.type, at }] });
      }
    }
  }
  const claimList = Array.from(claims.values());
  const heldWrites = claimList.filter((c) => c.mode === "write" && c.status === "held");
  const conflictMap = new Map();
  for (let i = 0; i < heldWrites.length; i += 1) {
    for (let j = i + 1; j < heldWrites.length; j += 1) {
      const a = heldWrites[i];
      const b = heldWrites[j];
      if (a.agent === b.agent || !pathsOverlap(a.path, b.path)) continue;
      const key = a.path.length >= b.path.length ? a.path : b.path;
      const set = conflictMap.get(key) || new Set();
      set.add(a.agent);
      set.add(b.agent);
      conflictMap.set(key, set);
    }
  }
  const conflicts = Array.from(conflictMap.entries()).map(([path, agents]) => ({ path, agents: Array.from(agents) }));
  return {
    paused,
    pausedAt,
    control,
    claims: claimList,
    handoffs: Array.from(handoffs.values()),
    conflicts,
    tasks: Array.from(tasks.values()),
    reviews: Array.from(reviews.values()),
    files: files.reverse(),
  };
}

function islandOf(state) {
  const ctl = state.control || DEFAULT_CONTROL;
  if (state.paused) return { title: "Paused", detail: "Sandbox", body: "Demo emergency pause is on. Agents in this browser session are held.", app: "runtime", tone: "orange" };
  if (ctl.network === "offline") return { title: "Offline", detail: "Sandbox", body: "Demo network is offline (simulated).", app: "runtime", tone: "orange" };
  if (ctl.readOnly) return { title: "Read-only", detail: "Sandbox", body: "Demo read-only mode is on.", app: "runtime", tone: "orange" };
  return { title: "Demo", detail: "Sandbox", body: "Public demo sandbox. Controls stay on this device.", app: "runtime", tone: "blue" };
}

function activityOf(state) {
  const ctl = state.control || DEFAULT_CONTROL;
  const link = state.paused ? "Paused" : ctl.network === "offline" ? "Offline (simulated)" : ctl.readOnly ? "Read-only" : "Online";
  return [{ kind: "runtime", tone: link === "Online" ? "green" : "orange", title: `Runtime · ${ctl.runtime}`, detail: `${link} · demo sandbox`, app: "runtime" }];
}

function auditOf(messages) {
  const events = messages.map((m, i) => ({
    id: m.id,
    seq: i + 1,
    from: m.from,
    kind: m.card ? `card:${m.card.type}` : m.kind || "message",
    title: String(m.text || "").slice(0, 140),
    at: m.time,
    prev: i === 0 ? "0".repeat(64) : messages[i - 1].id,
    hash: `demo${String(i + 1).padStart(60, "0")}`,
    payload: m.text || "",
  }));
  return { head: events.length ? events[events.length - 1].hash : "0".repeat(64), count: events.length, events };
}

export function snapshotDemoWorkflow(messages = []) {
  const state = foldDemoWorkflow(messages);
  return {
    thread: "guild",
    role: "demo",
    sandbox: true,
    ...state,
    island: islandOf(state),
    activity: activityOf(state),
    audit: auditOf(messages),
  };
}

export function normalizeDemoOp(input = {}) {
  const type = String(input.op || input.type || "");
  if (type === "control") {
    const card = { type };
    if (input.network !== undefined) card.network = input.network;
    if (input.runtime !== undefined) card.runtime = input.runtime;
    if (input.agentAccess !== undefined) card.agentAccess = Boolean(input.agentAccess);
    if (input.readOnly !== undefined) card.readOnly = Boolean(input.readOnly);
    if (Object.keys(card).length === 1) throw new Error("nothing to change");
    return card;
  }
  if (type === "pause") return { type, on: Boolean(input.on) };
  if (type === "claim") {
    const path = normalizeClaimPath(input.path);
    const agent = String(input.agent || "").trim();
    if (!path || !agent) throw new Error("path and agent are required");
    return { type, path, agent, mode: input.mode === "read" ? "read" : "write", intent: String(input.intent || "") };
  }
  if (type === "release") return { type, path: normalizeClaimPath(input.path), agent: String(input.agent || "") };
  if (type === "handoff") {
    const path = normalizeClaimPath(input.path);
    const from = String(input.from || "").trim();
    const to = String(input.to || "").trim();
    if (!path || !from || !to || from === to) throw new Error("path, from, and distinct to are required");
    return { type, handoffId: newId("h"), path, from, to, intent: String(input.intent || "") };
  }
  if (type === "accept_handoff") return { type, handoffId: String(input.handoffId || "") };
  if (type === "decline_handoff") return { type, handoffId: String(input.handoffId || "") };
  if (type === "task") {
    const title = String(input.title || "").trim();
    const agent = String(input.agent || "").trim();
    if (!title || !agent) throw new Error("title and agent are required");
    return { type, taskId: newId("t"), title, detail: String(input.detail || ""), agent, path: String(input.path || "") };
  }
  if (type === "task_status") return { type, taskId: String(input.taskId || ""), status: String(input.status || "") };
  if (type === "review") {
    return { type, reviewId: newId("r"), title: String(input.title || "").trim(), author: String(input.author || ""), revision: String(input.revision || ""), path: String(input.path || "") };
  }
  if (type === "revision") return { type, reviewId: String(input.reviewId || ""), revision: String(input.revision || "") };
  if (type === "approve" || type === "reject") return { type, reviewId: String(input.reviewId || ""), revision: String(input.revision || "") };
  throw new Error("unknown op");
}

export function applyDemoOp(messages, op) {
  const card = normalizeDemoOp(op);
  const next = {
    id: newId("m"),
    from: "owner",
    name: "You",
    kind: "card",
    text: `Demo sandbox · ${card.type}`,
    time: nowIso(),
    card,
  };
  return [...messages, next];
}

export function readDemoWorkflowMessages(storage) {
  try {
    const raw = (storage || (typeof window !== "undefined" ? window.localStorage : null))?.getItem(DEMO_WORKFLOW_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function writeDemoWorkflowMessages(messages, storage) {
  try {
    (storage || (typeof window !== "undefined" ? window.localStorage : null))?.setItem(DEMO_WORKFLOW_KEY, JSON.stringify((messages || []).slice(-80)));
  } catch {
    // quota
  }
}
