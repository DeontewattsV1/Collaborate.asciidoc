// Device-local workflow for the public demo. The server refuses demo role
// mutations (assertAllowed). This fold mirrors the controls the phone shows
// and never leaves the browser.

export const SANDBOX_KEY = "devguild_sandbox_workflow_v1";

export function emptySandbox() {
  return {
    paused: false,
    pausedAt: "",
    control: { network: "online", agentAccess: true, runtime: "hybrid", readOnly: false },
    claims: [],
    tasks: [],
    reviews: [],
    files: [],
    events: [],
  };
}

function clone(state) {
  const base = emptySandbox();
  const src = state && typeof state === "object" ? state : {};
  return {
    paused: Boolean(src.paused),
    pausedAt: String(src.pausedAt || ""),
    control: { ...base.control, ...(src.control || {}) },
    claims: Array.isArray(src.claims) ? src.claims.map((c) => ({ ...c })) : [],
    tasks: Array.isArray(src.tasks) ? src.tasks.map((t) => ({ ...t })) : [],
    reviews: Array.isArray(src.reviews) ? src.reviews.map((r) => ({ ...r, history: Array.isArray(r.history) ? r.history.map((h) => ({ ...h })) : [] })) : [],
    files: Array.isArray(src.files) ? src.files.map((f) => ({ ...f })) : [],
    events: Array.isArray(src.events) ? src.events.map((e) => ({ ...e })) : [],
  };
}

export function sandboxHold(state) {
  const s = clone(state);
  const ctl = s.control;
  if (s.paused) return "Emergency pause is on. Agents are held in this demo sandbox.";
  if (ctl.network === "offline") return "Workspace offline (simulated). Agents are held in this demo sandbox.";
  if (ctl.readOnly) return "Read-only mode is on. Agents are held in this demo sandbox.";
  if (ctl.agentAccess === false) return "Agent access is off. Agents are held in this demo sandbox.";
  if (ctl.runtime === "local") return "Local runtime. Agents are held in this demo sandbox.";
  return "";
}

function pushEvent(state, kind, title, now) {
  state.events.push({
    id: `sandbox-${state.events.length + 1}`,
    kind: `card:${kind}`,
    title: String(title || kind).slice(0, 140),
    at: now,
    from: "owner",
    hash: "sandbox",
  });
  if (state.events.length > 80) state.events.splice(0, state.events.length - 80);
}

function conflictsOf(claims) {
  const map = new Map();
  for (const c of claims) {
    if (c.mode !== "write" || c.status !== "held") continue;
    const list = map.get(c.path) || [];
    list.push(c);
    map.set(c.path, list);
  }
  return Array.from(map.entries()).filter(([, list]) => list.length > 1).map(([path, list]) => ({
    path,
    agents: list.map((c) => c.agent),
  }));
}

function islandOf(state, conflicts) {
  const ctl = state.control;
  if (state.paused) return { title: "Paused", detail: "Sandbox", body: "Emergency pause is on in this demo sandbox. The server is unchanged.", app: "runtime", tone: "orange" };
  if (ctl.network === "offline") return { title: "Offline", detail: "Sandbox", body: "Simulated offline. Workflow actions are held on this device.", app: "runtime", tone: "orange" };
  if (ctl.readOnly) return { title: "Read-only", detail: "Sandbox", body: "Read-only is on in this demo sandbox.", app: "runtime", tone: "orange" };
  if (conflicts.length) {
    const c = conflicts[0];
    return { title: "Overlap", detail: "Sandbox", body: `More than one write wants ${c.path}.`, app: "claims", tone: "orange" };
  }
  const pending = state.reviews.find((r) => r.status === "pending");
  if (pending) return { title: "Review", detail: "Sandbox", body: `${pending.title} is waiting. Approving never merges.`, app: "reviews", tone: "blue" };
  return { title: "Sandbox", detail: ctl.runtime, body: "Demo controls stay on this device. The live guild is unchanged.", app: "runtime", tone: "blue" };
}

function activityOf(state, conflicts) {
  const ctl = state.control;
  const items = [];
  for (const t of state.tasks.filter((t) => t.status === "active").slice(0, 3)) {
    items.push({ kind: "execution", tone: "blue", title: `@${t.agent || "agent"} is working`, detail: t.title, app: "tasks" });
  }
  for (const c of conflicts) items.push({ kind: "conflict", tone: "orange", title: "File claim conflict", detail: c.path, app: "claims" });
  const link = state.paused ? "Paused" : ctl.network === "offline" ? "Offline (simulated)" : ctl.readOnly ? "Read-only" : "Online";
  items.push({
    kind: "runtime",
    tone: link === "Online" ? "green" : "orange",
    title: `Runtime · ${ctl.runtime}`,
    detail: `${link}${ctl.agentAccess ? "" : " · agent access off"} · sandbox`,
    app: "runtime",
  });
  return items;
}

export function sandboxView(state) {
  const s = clone(state);
  const conflicts = conflictsOf(s.claims);
  return {
    sandbox: true,
    paused: s.paused,
    pausedAt: s.pausedAt,
    control: s.control,
    claims: s.claims,
    conflicts,
    tasks: s.tasks,
    reviews: s.reviews,
    files: s.files,
    audit: { head: "sandbox", count: s.events.length, events: s.events.slice(-40) },
    island: islandOf(s, conflicts),
    activity: activityOf(s, conflicts),
  };
}

export function applySandbox(state, op, now = new Date().toISOString()) {
  const next = clone(state);
  const type = op && op.op;
  if (!type) throw new Error("Choose an action.");
  const exempt = type === "control" || type === "pause" || type === "file" || type === "sync";
  const hold = sandboxHold(next);
  if (!exempt && hold) throw new Error(`${hold} This sandbox never changes the server.`);
  if (type === "sync") {
    pushEvent(next, "control", "Sandbox refreshed", now);
    return next;
  }
  if (type === "control") {
    const ctl = { ...next.control };
    if (op.network !== undefined) {
      if (op.network !== "online" && op.network !== "offline") throw new Error("Network must be online or offline.");
      ctl.network = op.network;
    }
    if (op.agentAccess !== undefined) ctl.agentAccess = Boolean(op.agentAccess);
    if (op.runtime !== undefined) {
      if (!["local", "hybrid", "cloud"].includes(op.runtime)) throw new Error("Runtime must be local, hybrid, or cloud.");
      ctl.runtime = op.runtime;
    }
    if (op.readOnly !== undefined) ctl.readOnly = Boolean(op.readOnly);
    next.control = ctl;
    pushEvent(next, "control", `Sandbox control · ${ctl.runtime} · ${ctl.network}`, now);
    return next;
  }
  if (type === "pause") {
    next.paused = Boolean(op.on);
    next.pausedAt = next.paused ? now : "";
    pushEvent(next, "pause", next.paused ? "Sandbox pause on" : "Sandbox pause off", now);
    return next;
  }
  if (type === "file") {
    const name = String(op.name || "").trim().slice(0, 180);
    if (!name) throw new Error("Choose a file to preview.");
    next.files.unshift({
      name,
      sender: "You",
      at: now,
      messageId: `sandbox-file-${next.files.length + 1}`,
      size: Number(op.size) || 0,
      type: String(op.type || ""),
      sandbox: true,
    });
    pushEvent(next, "control", `Preview ${name}`, now);
    return next;
  }
  if (type === "claim") {
    const path = String(op.path || "").trim();
    const agent = String(op.agent || "").trim();
    if (!path || !agent) throw new Error("Path and agent are required.");
    const mode = op.mode === "read" ? "read" : "write";
    if (next.claims.some((c) => c.status === "held" && c.path === path && c.agent === agent)) {
      throw new Error("That agent already holds this path in the sandbox.");
    }
    next.claims.push({
      id: `sandbox-claim-${next.claims.length + 1}`,
      path,
      agent,
      mode,
      intent: String(op.intent || "").slice(0, 280),
      status: "held",
      at: now,
    });
    pushEvent(next, "claim", `Claim ${path}`, now);
    return next;
  }
  if (type === "release") {
    const hit = next.claims.find((c) => c.status === "held" && c.path === op.path && c.agent === op.agent);
    if (!hit) throw new Error("No held sandbox claim for that path and agent.");
    hit.status = "released";
    pushEvent(next, "release", `Released ${hit.path}`, now);
    return next;
  }
  if (type === "task") {
    const title = String(op.title || "").trim();
    const agent = String(op.agent || "").trim();
    if (!title || !agent) throw new Error("Title and assignee are required.");
    next.tasks.push({
      id: `sandbox-task-${next.tasks.length + 1}`,
      title: title.slice(0, 140),
      agent,
      detail: String(op.detail || "").slice(0, 600),
      path: String(op.path || ""),
      status: "active",
      at: now,
    });
    pushEvent(next, "task", title, now);
    return next;
  }
  if (type === "task_status") {
    const task = next.tasks.find((t) => t.id === op.taskId);
    if (!task) throw new Error("Unknown sandbox task.");
    task.status = String(op.status || "active");
    pushEvent(next, "task", `${task.title} · ${task.status}`, now);
    return next;
  }
  if (type === "review") {
    const title = String(op.title || "").trim();
    const author = String(op.author || "").trim();
    const revision = String(op.revision || "").trim();
    if (!title || !author || !revision) throw new Error("Title, author, and revision are required.");
    next.reviews.push({
      id: `sandbox-review-${next.reviews.length + 1}`,
      title: title.slice(0, 140),
      author,
      reviewer: "owner",
      path: String(op.path || ""),
      status: "pending",
      currentRevision: revision.slice(0, 64),
      approvedRevision: "",
      note: "",
      history: [{ revision, event: "opened", at: now }],
    });
    pushEvent(next, "review", title, now);
    return next;
  }
  if (type === "revision" || type === "approve" || type === "reject") {
    const review = next.reviews.find((r) => r.id === op.reviewId);
    if (!review) throw new Error("Unknown sandbox review.");
    if (type === "revision") {
      const revision = String(op.revision || "").trim();
      if (!revision || revision === review.currentRevision) throw new Error("Enter a new revision.");
      review.currentRevision = revision;
      if (review.status === "approved") review.status = "invalidated";
      review.history.push({ revision, event: "revision", at: now });
      pushEvent(next, "revision", `${review.title} · ${revision}`, now);
      return next;
    }
    if (review.currentRevision !== op.revision) throw new Error("That revision is not current.");
    review.status = type === "approve" ? "approved" : "rejected";
    if (type === "approve") review.approvedRevision = review.currentRevision;
    review.history.push({ revision: review.currentRevision, event: review.status, at: now });
    pushEvent(next, type, `${review.status} ${review.currentRevision}`, now);
    return next;
  }
  throw new Error("That action is not available in the demo sandbox.");
}
