"use client";

// Guild apps: the home grid, Claims, Tasks, Reviews, Audit, Files, Runtime,
// Terminal and Settings screens from the "Dev Guild iOS" concept, wired to
// the real backend (/api/guild/workflow, /api/health, the Fly terminal).
import { useCallback, useEffect, useState } from "react";
import { timeLabel } from "./components";

const P = {
  messages: "M7.9 20A9 9 0 1 0 4 16.1L2 22Z",
  users: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75",
  grid: "M3 3h7v7H3zM14 3h7v7h-7zM14 14h7v7h-7zM3 14h7v7H3z",
  gear: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z",
  claims: "M18 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6M6 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6M18 22a3 3 0 1 0 0-6 3 3 0 0 0 0 6M8.6 13.5l6.8 4M15.4 6.5l-6.8 4",
  tasks: "M3 5l2 2 4-4M3 17l2 2 4-4M13 6h8M13 12h8M13 18h8",
  review: "M6 3v12M18 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6M6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6M18 9a9 9 0 0 1-9 9",
  audit: "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M16 13H8M16 17H8M10 9H8",
  files: "M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z",
  runtime: "M4 4h16v16H4zM9 9h6v6H9zM9 1v3M15 1v3M9 20v3M15 20v3M20 9h3M20 14h3M1 9h3M1 14h3",
  terminal: "M4 17l6-6-6-6M12 19h8",
  key: "M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.78 7.78 5.5 5.5 0 0 1 7.78-7.78zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4",
  chevron: "M15 18l-6-6 6-6",
  plus: "M12 5v14M5 12h14",
};

export function Icon({ name, size = 22 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={P[name] || P.grid} />
    </svg>
  );
}

export const APPS = [
  { id: "claims", label: "Claims", icon: "claims", tint: "orange" },
  { id: "tasks", label: "Tasks", icon: "tasks", tint: "green" },
  { id: "reviews", label: "Reviews", icon: "review", tint: "blue" },
  { id: "audit", label: "Audit", icon: "audit", tint: "red" },
  { id: "files", label: "Files", icon: "files", tint: "orange" },
  { id: "terminal", label: "Terminal", icon: "terminal", tint: "gray" },
  { id: "runtime", label: "Runtime", icon: "runtime", tint: "violet" },
  { id: "secrets", label: "Secrets", icon: "key", tint: "violet", ownerOnly: true },
  { id: "settings", label: "Settings", icon: "gear", tint: "gray" },
];

async function call(path, options) {
  const res = await fetch(path, { ...options, headers: { "Content-Type": "application/json", ...(options && options.headers) } });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "The guild didn't answer.");
  return data;
}

const DEMO_WF_KEY = "devguild_demo_wf_v1";

function demoHashHex(input) {
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i += 1) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  const p1 = (h1 >>> 0).toString(16).padStart(8, "0");
  const p2 = (h2 >>> 0).toString(16).padStart(8, "0");
  return (p1 + p2 + p1 + p2 + p1 + p2 + p1 + p2).slice(0, 64);
}

function buildDemoIsland(s) {
  const ctl = s.control || {};
  if (s.paused) return { tone: "red", title: "Paused (Demo)", body: "Emergency pause is on in this local sandbox.", app: "runtime" };
  if (ctl.network === "offline") return { tone: "orange", title: "Offline (Simulated)", body: "Network toggled offline in local sandbox.", app: "runtime" };
  if (ctl.readOnly) return { tone: "orange", title: "Read-only (Demo)", body: "Workflow mutations locked in local sandbox.", app: "runtime" };
  if (ctl.runtime === "local") return { tone: "blue", title: "Local runtime", body: "Agents held while in local runtime mode.", app: "runtime" };
  return { tone: "green", title: "Demo Sandbox", body: `${ctl.runtime || "hybrid"} runtime · ${s.claims.filter((c) => c.status === "held").length} active claims`, app: "runtime" };
}

function createInitialDemoWorkflow() {
  const now = new Date().toISOString();
  const prev0 = "0".repeat(64);
  const payload1 = JSON.stringify({ kind: "card:claim", path: "web/dev-guild/app/ui.js", agent: "claude", at: now });
  const hash1 = demoHashHex(`${prev0}\n${payload1}`);
  const payload2 = JSON.stringify({ kind: "card:claim", path: "internal/auth/session.go", agent: "grok", at: now });
  const hash2 = demoHashHex(`${hash1}\n${payload2}`);
  const base = {
    thread: "guild",
    role: "demo",
    paused: false,
    pausedAt: null,
    control: { network: "online", agentAccess: true, runtime: "hybrid", readOnly: false },
    claims: [
      { id: "demo-c1", path: "web/dev-guild/app/ui.js", agent: "claude", mode: "write", status: "held", intent: "Contacts roster & interactive controls", at: now },
      { id: "demo-c2", path: "internal/auth/session.go", agent: "grok", mode: "read", status: "held", intent: "Verify session guard & BotID routes", at: now },
    ],
    conflicts: [],
    tasks: [
      { id: "demo-t1", title: "Wire unified character avatars & per-contact MCP schemas", agent: "claude", status: "active", path: "web/dev-guild/app/components.js", at: now },
      { id: "demo-t2", title: "Verify Fly terminal & signed log links", agent: "gemini", status: "queued", path: "web/dev-guild/app/apps.js", at: now },
    ],
    reviews: [
      { id: "demo-r1", title: "Interactive demo controls & full roster", path: "web/dev-guild/lib/store.js", agent: "claude", revision: "rev-1", status: "pending", at: now },
    ],
    files: [
      { messageId: "demo-f1", name: "collaborate-claim.json", sender: "claude", at: now, preview: '{"agent":"claude","mode":"write","paths":["web/dev-guild/app/ui.js"],"status":"held"}' },
      { messageId: "demo-f2", name: "dev-tools-lifeline.json", sender: "tay", at: now, preview: '{"id":"dev-tools-lifeline","transport":"stdio JSON-RPC 2.0","tools":["collaborate_claim","collaborate_handoff"]}' },
      { messageId: "demo-f3", name: "agentterm-audit.log", sender: "gemini", at: now, preview: `sha256:${hash2.slice(0, 24)}... chain verified (2 sandbox events)` },
    ],
    audit: {
      head: hash2,
      count: 2,
      events: [
        { id: "demo-e1", kind: "card:claim", title: "claude claimed web/dev-guild/app/ui.js", from: "claude", at: now, prev: prev0, payload: payload1, hash: hash1 },
        { id: "demo-e2", kind: "card:claim", title: "grok claimed internal/auth/session.go", from: "grok", at: now, prev: hash1, payload: payload2, hash: hash2 },
      ],
    },
  };
  base.island = buildDemoIsland(base);
  base.activity = { label: "Sandbox ready", simulated: true };
  return base;
}

function appendDemoEvent(state, kind, title, from = "demo") {
  const at = new Date().toISOString();
  const prev = state.audit && state.audit.head ? state.audit.head : "0".repeat(64);
  const payload = JSON.stringify({ kind, title, from, at });
  const hash = demoHashHex(`${prev}\n${payload}`);
  const evt = { id: `demo-e-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, kind, title, from, at, prev, payload, hash };
  const events = [...((state.audit && state.audit.events) || []), evt].slice(-100);
  return { head: hash, count: events.length, events };
}

function applyDemoOp(prev, op) {
  const next = {
    ...prev,
    control: { ...(prev.control || { network: "online", agentAccess: true, runtime: "hybrid", readOnly: false }) },
    claims: [...(prev.claims || [])],
    tasks: [...(prev.tasks || [])],
    reviews: [...(prev.reviews || [])],
    files: [...(prev.files || [])],
    conflicts: [...(prev.conflicts || [])],
  };
  const now = new Date().toISOString();
  if (op.op === "control") {
    const changes = [];
    if (op.network !== undefined) { next.control.network = op.network; changes.push(`network=${op.network}`); }
    if (op.agentAccess !== undefined) { next.control.agentAccess = Boolean(op.agentAccess); changes.push(`agents=${op.agentAccess ? "on" : "off"}`); }
    if (op.runtime !== undefined) { next.control.runtime = op.runtime; changes.push(`runtime=${op.runtime}`); }
    if (op.readOnly !== undefined) { next.control.readOnly = Boolean(op.readOnly); changes.push(`readOnly=${op.readOnly ? "on" : "off"}`); }
    next.audit = appendDemoEvent(next, "card:control", `Control updated: ${changes.join(", ")}`);
  } else if (op.op === "pause") {
    next.paused = Boolean(op.on);
    next.pausedAt = next.paused ? now : null;
    next.audit = appendDemoEvent(next, "card:pause", next.paused ? "Emergency pause enabled (sandbox)" : "Emergency pause resumed (sandbox)");
  } else if (op.op === "claim" && op.path && op.agent) {
    next.claims.unshift({ id: `demo-c-${Date.now()}`, path: String(op.path).trim(), agent: op.agent, mode: op.mode || "write", status: "held", intent: op.intent || "", at: now });
    next.audit = appendDemoEvent(next, "card:claim", `${op.agent} claimed ${op.path} (${op.mode || "write"})`, op.agent);
  } else if (op.op === "release" && op.path) {
    next.claims = next.claims.map((c) => (c.path === op.path && (!op.agent || c.agent === op.agent) ? { ...c, status: "released" } : c));
    next.audit = appendDemoEvent(next, "card:release", `Released ${op.path}`, op.agent || "demo");
  } else if (op.op === "task" && op.title) {
    next.tasks.unshift({ id: `demo-t-${Date.now()}`, title: String(op.title).trim(), agent: op.agent || "claude", status: "active", path: op.path || "", at: now });
    next.audit = appendDemoEvent(next, "card:task", `New task: ${op.title}`, op.agent || "demo");
  } else if (op.op === "task_status" && op.id) {
    next.tasks = next.tasks.map((t) => (t.id === op.id ? { ...t, status: op.status || "done" } : t));
    next.audit = appendDemoEvent(next, "card:task_status", `Task updated -> ${op.status || "done"}`);
  } else if (op.op === "review" && op.title) {
    next.reviews.unshift({ id: `demo-r-${Date.now()}`, title: String(op.title).trim(), path: op.path || "", agent: op.agent || "claude", revision: "rev-1", status: "pending", at: now });
    next.audit = appendDemoEvent(next, "card:review", `Review requested: ${op.title}`);
  } else if ((op.op === "approve" || op.op === "reject") && op.id) {
    next.reviews = next.reviews.map((r) => (r.id === op.id ? { ...r, status: op.op === "approve" ? "approved" : "rejected" } : r));
    next.audit = appendDemoEvent(next, `card:${op.op}`, `Review ${op.op}d (sandbox)`);
  } else if (op.op === "add_file" && op.name) {
    next.files.unshift({ messageId: `demo-f-${Date.now()}`, name: op.name, sender: "you (sandbox)", at: now, preview: op.preview || "Local preview file (not uploaded to server in demo mode)." });
    next.audit = appendDemoEvent(next, "card:control", `Previewed local file: ${op.name}`);
  }
  next.island = buildDemoIsland(next);
  return next;
}

// useWorkflow loads and mutates the derived workflow state for one thread.
export function useWorkflow(thread, enabled, demoMode = false) {
  const [state, setState] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const loadDemoState = useCallback(() => {
    try {
      const saved = window.sessionStorage.getItem(DEMO_WF_KEY);
      if (saved) return JSON.parse(saved);
    } catch { /* ignore */ }
    return createInitialDemoWorkflow();
  }, []);

  const refresh = useCallback(async () => {
    if (!enabled) return;
    if (demoMode) {
      setState((prev) => prev || loadDemoState());
      setError("");
      return;
    }
    try {
      setState(await call(`/api/guild/workflow?thread=${encodeURIComponent(thread || "guild")}`));
      setError("");
    } catch (err) {
      setError(err.message);
    }
  }, [thread, enabled, demoMode, loadDemoState]);

  useEffect(() => { refresh(); }, [refresh]);

  const act = useCallback(async (op) => {
    if (demoMode) {
      setState((prev) => {
        const base = prev || loadDemoState();
        const next = applyDemoOp(base, op);
        try { window.sessionStorage.setItem(DEMO_WF_KEY, JSON.stringify(next)); } catch { /* ignore */ }
        return next;
      });
      setError("");
      return true;
    }
    setBusy(true);
    try {
      setState(await call("/api/guild/workflow", { method: "POST", body: JSON.stringify({ thread: thread || "guild", ...op }) }));
      setError("");
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    } finally {
      setBusy(false);
    }
  }, [thread, demoMode, loadDemoState]);

  const resetDemo = useCallback(() => {
    if (!demoMode) return;
    const fresh = createInitialDemoWorkflow();
    try { window.sessionStorage.setItem(DEMO_WF_KEY, JSON.stringify(fresh)); } catch { /* ignore */ }
    setState(fresh);
    setError("");
  }, [demoMode]);

  return { state, error, busy, refresh, act, demoSandbox: Boolean(demoMode), resetDemo };
}

// ---- Appearance (Settings) -------------------------------------------------
const APPEARANCE_KEY = "devguild_appearance_v1";
const DEFAULT_APPEARANCE = { theme: "dark", largeText: false, reduceMotion: false, haptics: true };

export function readAppearance() {
  try {
    return { ...DEFAULT_APPEARANCE, ...JSON.parse(window.localStorage.getItem(APPEARANCE_KEY) || "{}") };
  } catch {
    return { ...DEFAULT_APPEARANCE };
  }
}

export function applyAppearance(a) {
  const root = document.documentElement;
  root.dataset.theme = a.theme;
  root.dataset.largeText = a.largeText ? "1" : "";
  root.dataset.reduceMotion = a.reduceMotion ? "1" : "";
}

export function useAppearance() {
  const [appearance, setAppearance] = useState(DEFAULT_APPEARANCE);
  useEffect(() => {
    const a = readAppearance();
    setAppearance(a);
    applyAppearance(a);
  }, []);
  const update = useCallback((patch) => {
    setAppearance((prev) => {
      const next = { ...prev, ...patch };
      try { window.localStorage.setItem(APPEARANCE_KEY, JSON.stringify(next)); } catch { /* quota */ }
      applyAppearance(next);
      return next;
    });
  }, []);
  return [appearance, update];
}

export function haptic(appearance) {
  if (appearance && appearance.haptics === false) return;
  try { if (navigator.vibrate) navigator.vibrate(8); } catch { /* unsupported */ }
}

// ---- Shared bits -------------------------------------------------------------
export function Island({ island, onOpen }) {
  if (!island) return null;
  return (
    <button type="button" className={`island-pill tone-${island.tone}`} onClick={() => onOpen && onOpen(island.app)} title={island.body} aria-label={`${island.title}: ${island.body}`}>
      <strong>{island.title}</strong>
      <span>{island.detail}</span>
    </button>
  );
}

function Group({ title, footer, children }) {
  return (
    <section className="ios-group">
      {title ? <div className="ios-group-title">{title}</div> : null}
      <div className="ios-group-card">{children}</div>
      {footer ? <div className="ios-group-footer">{footer}</div> : null}
    </section>
  );
}

function Row({ title, sub, right, onClick, tone }) {
  const Tag = onClick ? "button" : "div";
  return (
    <Tag type={onClick ? "button" : undefined} className={`ios-row${onClick ? " tappable" : ""}`} onClick={onClick}>
      <div className="ios-row-main">
        <div className={`ios-row-title${tone ? ` tone-text-${tone}` : ""}`}>{title}</div>
        {sub ? <div className="ios-row-sub">{sub}</div> : null}
      </div>
      {right != null ? <div className="ios-row-right">{right}</div> : null}
    </Tag>
  );
}

function Empty({ children }) {
  return <p className="ios-empty">{children}</p>;
}

function AgentSelect({ value, onChange, agents, label = "Agent" }) {
  return (
    <label className="ios-field">
      <span>{label}</span>
      <select className="field-input" value={value} onChange={(e) => onChange(e.target.value)} required>
        <option value="">Choose…</option>
        {agents.map((a) => <option key={a.id} value={a.id}>{a.name} (@{a.id})</option>)}
      </select>
    </label>
  );
}

const statusTone = { held: "green", released: "gray", queued: "gray", active: "blue", blocked: "red", review: "orange", done: "green", paused: "gray", pending: "blue", approved: "green", rejected: "red", invalidated: "red" };

function Badge({ status }) {
  return <span className={`status-badge tone-${statusTone[status] || "gray"}`}>{status}</span>;
}

// ---- Home grid ---------------------------------------------------------------
export function AppsHome({ onOpen, island, role, counts = {} }) {
  return (
    <div className="apps-home">
      {island ? (
        <button type="button" className="widget-card" onClick={() => onOpen(island.app === "home" ? "claims" : island.app)}>
          <span className={`widget-dot tone-${island.tone}`} />
          <div>
            <strong>{island.title}</strong>
            <p>{island.body}</p>
          </div>
        </button>
      ) : null}
      <div className="app-grid">
        {APPS.filter((a) => !a.ownerOnly || role === "owner").map((a) => (
          <button type="button" key={a.id} className="app-icon" onClick={() => onOpen(a.id)} aria-label={a.label}>
            <span className={`app-glyph tint-${a.tint}`}>
              <Icon name={a.icon} size={26} />
              {counts[a.id] ? <span className="app-count">{counts[a.id]}</span> : null}
            </span>
            <span className="app-label">{a.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

// ---- Screens -------------------------------------------------------------------
function PausedNote({ state }) {
  return state && state.paused ? <div className="err-banner">Emergency pause is on. Turn it off in Runtime to record new work.</div> : null;
}

export function ClaimsApp({ wf, agents, readOnly }) {
  const [path, setPath] = useState("");
  const [agent, setAgent] = useState("");
  const [mode, setMode] = useState("write");
  const [intent, setIntent] = useState("");
  const s = wf.state;
  const held = s ? s.claims.filter((c) => c.status === "held") : [];
  const released = s ? s.claims.filter((c) => c.status === "released").slice(-10).reverse() : [];
  return (
    <>
      <PausedNote state={s} />
      {s && s.conflicts.length ? (
        <Group title="Overlap">
          {s.conflicts.map((c) => <Row key={c.path} tone="orange" title={c.path} sub={`Write claims from ${c.agents.map((a) => `@${a}`).join(", ")}. Release one so a single agent owns it.`} />)}
        </Group>
      ) : null}
      <Group title={`Held (${held.length})`} footer="Collaborate-Claim paths: one writer per path keeps parallel agent PRs conflict-free.">
        {held.length ? held.map((c) => (
          <Row key={c.id} title={c.path} sub={`@${c.agent} · ${c.mode}${c.intent ? ` · ${c.intent}` : ""} · ${timeLabel(c.at)}`}
            right={readOnly ? <Badge status={c.mode === "write" ? "held" : "queued"} /> : <button type="button" className="pill-btn" disabled={wf.busy} onClick={() => wf.act({ op: "release", path: c.path, agent: c.agent })}>Release</button>} />
        )) : <Empty>No paths are claimed.</Empty>}
      </Group>
      {!readOnly ? (
        <form className="ios-group form-stack" onSubmit={async (e) => { e.preventDefault(); if (await wf.act({ op: "claim", path, agent, mode, intent })) { setPath(""); setIntent(""); } }}>
          <div className="ios-group-title">New claim</div>
          <div className="ios-group-card pad">
            <label className="ios-field"><span>Path</span><input className="field-input" required placeholder="internal/auth/session.go" value={path} onChange={(e) => setPath(e.target.value)} /></label>
            <AgentSelect value={agent} onChange={setAgent} agents={agents} />
            <div className="ios-seg compact" role="group" aria-label="Claim mode">
              {["write", "read"].map((m) => <button type="button" key={m} className={mode === m ? "active" : ""} onClick={() => setMode(m)}>{m}</button>)}
            </div>
            <label className="ios-field"><span>Intent (optional)</span><input className="field-input" maxLength={280} placeholder="Fix revoked sessions" value={intent} onChange={(e) => setIntent(e.target.value)} /></label>
            <button type="submit" className="pill-btn primary full" disabled={wf.busy || !path.trim() || !agent}>Claim path</button>
          </div>
        </form>
      ) : null}
      {released.length ? <Group title="Recently released">{released.map((c) => <Row key={c.id} title={c.path} sub={`@${c.agent} · ${c.mode}`} right={<Badge status="released" />} />)}</Group> : null}
    </>
  );
}

export function TasksApp({ wf, agents, readOnly }) {
  const [title, setTitle] = useState("");
  const [agent, setAgent] = useState("");
  const [detail, setDetail] = useState("");
  const s = wf.state;
  const tasks = s ? [...s.tasks].reverse() : [];
  const order = ["queued", "active", "blocked", "review", "done", "paused"];
  return (
    <>
      <PausedNote state={s} />
      <Group title={`Tasks (${tasks.length})`}>
        {tasks.length ? tasks.map((t) => (
          <div className="ios-row" key={t.id}>
            <div className="ios-row-main">
              <div className="ios-row-title">{t.title}</div>
              <div className="ios-row-sub">@{t.agent || "unassigned"}{t.path ? ` · ${t.path}` : ""}{t.detail ? ` · ${t.detail}` : ""}</div>
            </div>
            <div className="ios-row-right">
              {readOnly ? <Badge status={t.status} /> : (
                <select className="status-select" aria-label={`Status for ${t.title}`} value={t.status} disabled={wf.busy} onChange={(e) => wf.act({ op: "task_status", taskId: t.id, status: e.target.value })}>
                  {order.map((o) => <option key={o} value={o}>{o}</option>)}
                </select>
              )}
            </div>
          </div>
        )) : <Empty>No tasks yet. Agents can also create them from chat.</Empty>}
      </Group>
      {!readOnly ? (
        <form className="ios-group form-stack" onSubmit={async (e) => { e.preventDefault(); if (await wf.act({ op: "task", title, agent, detail })) { setTitle(""); setDetail(""); } }}>
          <div className="ios-group-title">New task</div>
          <div className="ios-group-card pad">
            <label className="ios-field"><span>Title</span><input className="field-input" required maxLength={140} placeholder="Separate the two write claims" value={title} onChange={(e) => setTitle(e.target.value)} /></label>
            <AgentSelect value={agent} onChange={setAgent} agents={agents} label="Assignee" />
            <label className="ios-field"><span>Detail (optional)</span><input className="field-input" maxLength={600} value={detail} onChange={(e) => setDetail(e.target.value)} /></label>
            <button type="submit" className="pill-btn primary full" disabled={wf.busy || !title.trim() || !agent}>Add task</button>
          </div>
        </form>
      ) : null}
    </>
  );
}

export function ReviewsApp({ wf, agents, role, readOnly }) {
  const [title, setTitle] = useState("");
  const [author, setAuthor] = useState("");
  const [revision, setRevision] = useState("");
  const [path, setPath] = useState("");
  const [newRev, setNewRev] = useState({});
  const s = wf.state;
  const reviews = s ? [...s.reviews].reverse() : [];
  const owner = role === "owner";
  return (
    <>
      <PausedNote state={s} />
      {reviews.length ? reviews.map((r) => (
        <Group key={r.id} title={r.title} footer="An approval binds to one revision. A new revision voids it, and approving never merges.">
          <Row title={`Revision ${r.currentRevision}`} sub={`@${r.author} → @${r.reviewer}${r.path ? ` · ${r.path}` : ""}`} right={<Badge status={r.status} />} />
          {r.approvedRevision && r.approvedRevision !== r.currentRevision ? <Row tone="red" title={`Approval of ${r.approvedRevision} is void`} sub={`Current revision is ${r.currentRevision}.`} /> : null}
          {r.note ? <Row title="Note" sub={r.note} /> : null}
          {r.history.slice(-4).map((h, i) => <Row key={i} title={`${h.event} · ${h.revision}`} sub={timeLabel(h.at)} />)}
          {!readOnly ? (
            <div className="ios-row actions">
              {owner && r.status !== "approved" ? <button type="button" className="pill-btn primary" disabled={wf.busy} onClick={() => { if (window.confirm(`Approve revision ${r.currentRevision}? Approving never merges.`)) wf.act({ op: "approve", reviewId: r.id, revision: r.currentRevision }); }}>Approve {r.currentRevision}</button> : null}
              {owner && r.status !== "rejected" ? <button type="button" className="pill-btn" disabled={wf.busy} onClick={() => wf.act({ op: "reject", reviewId: r.id, revision: r.currentRevision })}>Reject</button> : null}
              <form className="inline-form" onSubmit={async (e) => { e.preventDefault(); if (await wf.act({ op: "revision", reviewId: r.id, revision: newRev[r.id] || "" })) setNewRev((x) => ({ ...x, [r.id]: "" })); }}>
                <input className="field-input" aria-label="New revision" placeholder="new rev" value={newRev[r.id] || ""} onChange={(e) => setNewRev((x) => ({ ...x, [r.id]: e.target.value }))} />
                <button type="submit" className="pill-btn" disabled={wf.busy || !(newRev[r.id] || "").trim()}>Update</button>
              </form>
            </div>
          ) : null}
        </Group>
      )) : <Group title="Reviews"><Empty>No reviews requested.</Empty></Group>}
      {!readOnly ? (
        <form className="ios-group form-stack" onSubmit={async (e) => { e.preventDefault(); if (await wf.act({ op: "review", title, author, revision, path })) { setTitle(""); setRevision(""); setPath(""); } }}>
          <div className="ios-group-title">Request review</div>
          <div className="ios-group-card pad">
            <label className="ios-field"><span>Title</span><input className="field-input" required maxLength={140} placeholder="Fix revoked sessions" value={title} onChange={(e) => setTitle(e.target.value)} /></label>
            <AgentSelect value={author} onChange={setAuthor} agents={agents} label="Author" />
            <div className="two-col">
              <label className="ios-field"><span>Revision</span><input className="field-input" required placeholder="7f3a1c" value={revision} onChange={(e) => setRevision(e.target.value)} /></label>
              <label className="ios-field"><span>Path (optional)</span><input className="field-input" placeholder="internal/auth" value={path} onChange={(e) => setPath(e.target.value)} /></label>
            </div>
            <button type="submit" className="pill-btn primary full" disabled={wf.busy || !title.trim() || !author || !revision.trim()}>Request review</button>
          </div>
        </form>
      ) : null}
    </>
  );
}

async function verifyLocally(events) {
  if (!events.length || !(window.crypto && window.crypto.subtle)) return null;
  const enc = new TextEncoder();
  let prev = events[0].prev;
  for (let i = 0; i < events.length; i++) {
    const e = events[i];
    const buf = await window.crypto.subtle.digest("SHA-256", enc.encode(`${prev}\n${e.payload}`));
    const hex = Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
    if (e.prev !== prev || hex !== e.hash) return { ok: false, index: i };
    prev = e.hash;
  }
  return { ok: true, index: -1 };
}

export function AuditApp({ wf }) {
  const [check, setCheck] = useState(null);
  const audit = wf.state && wf.state.audit;
  const events = audit ? [...audit.events].reverse() : [];
  return (
    <>
      <Group title="Chain" footer="SHA-256 chain recomputed over this chat's stored transcript and re-verified in your browser. The agent terminal's signed log on Fly is the authoritative record.">
        <Row title="Head" sub={audit ? `${audit.head.slice(0, 16)}… · ${audit.count} events` : "Loading…"} />
        <Row title="Verify in this browser" sub={check ? (check.ok ? "Chain intact" : `Broken at event ${check.index + 1}`) : "Not run yet"}
          right={<button type="button" className="pill-btn primary" disabled={!audit} onClick={async () => setCheck(await verifyLocally(audit.events))}>Verify</button>} />
        <Row title="Signed terminal log" sub="agentterm /api/verify on Fly" right={<a className="pill-btn" href="https://collaborate-asciidoc.fly.dev/api/verify" target="_blank" rel="noreferrer">Open</a>} />
      </Group>
      <Group title="Events">
        {events.length ? events.slice(0, 60).map((e) => <Row key={e.id} title={e.title || e.kind} sub={`${e.kind} · @${e.from} · ${timeLabel(e.at)} · ${e.hash.slice(0, 10)}`} />) : <Empty>No events yet.</Empty>}
      </Group>
    </>
  );
}

export function FilesApp({ wf, uploadsNote }) {
  const files = (wf.state && wf.state.files) || [];
  const [selected, setSelected] = useState(null);
  return (
    <>
      <Group title={`Files in this chat (${files.length})`} footer={uploadsNote}>
        {files.length ? files.map((f, i) => (
          <Row
            key={`${f.messageId}-${i}`}
            title={f.name}
            sub={`${f.sender} · ${timeLabel(f.at)}`}
            right={<button type="button" className="pill-btn" onClick={() => setSelected(selected && selected.name === f.name ? null : f)}>{selected && selected.name === f.name ? "Hide" : "Preview"}</button>}
          />
        )) : <Empty>No attachments yet. Use + in the composer to attach an image or PDF.</Empty>}
      </Group>
      {selected ? (
        <Group title={`Preview · ${selected.name}`}>
          <div style={{ padding: "10px 14px" }}>
            <pre className="spec-code">{selected.preview || "Binary attachment stored in guild thread."}</pre>
          </div>
        </Group>
      ) : null}
      {wf.demoSandbox ? (
        <Group title="Sandbox preview" footer="In public demo mode, local file previews stay strictly in your browser and never upload to the server.">
          <div className="ios-row">
            <div className="ios-row-main">
              <div className="ios-row-title">Preview a local file</div>
              <div className="ios-row-sub">Inspect filename &amp; size in this sandbox</div>
            </div>
            <label className="pill-btn primary" style={{ cursor: "pointer" }}>
              Choose
              <input
                type="file"
                style={{ display: "none" }}
                onChange={(e) => {
                  const file = e.target.files && e.target.files[0];
                  if (!file) return;
                  wf.act({ op: "add_file", name: file.name, preview: `Local sandbox file: ${file.name} (${(file.size / 1024).toFixed(1)} KB, ${file.type || "unknown type"})` });
                  e.target.value = "";
                }}
              />
            </label>
          </div>
        </Group>
      ) : null}
    </>
  );
}

export function RuntimeApp({ wf, role }) {
  const [health, setHealth] = useState(null);
  const [online, setOnline] = useState(true);
  useEffect(() => {
    let alive = true;
    fetch("/api/health").then((r) => r.json()).then((h) => { if (alive) setHealth(h); }).catch(() => { if (alive) setHealth({ ok: false }); });
    const update = () => setOnline(navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => { alive = false; window.removeEventListener("online", update); window.removeEventListener("offline", update); };
  }, []);
  const s = wf.state;
  return (
    <>
      <Group title="Status">
        <Row title="Network" sub={online ? "Online" : "Offline: sending is held until the link returns."} right={<Badge status={online ? "done" : "blocked"} />} />
        <Row title="Server" sub={health ? (health.ok ? "Healthy" : "Unhealthy") : "Checking…"} right={health ? <Badge status={health.ok ? "done" : "blocked"} /> : null} />
        {health && health.store ? <Row title="Room store" sub={`${health.store}${health.db ? ` · database ${health.db}` : ""}`} /> : null}
        {health && health.uploads ? <Row title="Uploads" sub={health.uploads} /> : null}
      </Group>
      <Group title="Emergency pause" footer="When on, the server refuses new claims, tasks and reviews for this chat until you turn it off. Chat itself keeps working.">
        <Row title={s && s.paused ? "Paused" : "Running"} sub={s && s.paused && s.pausedAt ? `Since ${timeLabel(s.pausedAt)}` : "Workflow actions allowed"}
          right={role === "owner" || wf.demoSandbox ? (
            <label className="ios-switch">
              <input type="checkbox" checked={!!(s && s.paused)} disabled={!s || wf.busy} onChange={(e) => { const on = e.target.checked; if (wf.demoSandbox || !on || window.confirm("Turn on the emergency pause? New claims, tasks and reviews will be refused.")) wf.act({ op: "pause", on }); }} aria-label="Emergency pause" />
              <span />
            </label>
          ) : <Badge status={s && s.paused ? "paused" : "active"} />} />
      </Group>
    </>
  );
}

export function TerminalApp({ wf }) {
  const [showLog, setShowLog] = useState(false);
  const events = (wf && wf.state && wf.state.audit && wf.state.audit.events) || [];
  return (
    <>
      <Group title="Agent terminal" footer="The live agent terminal runs on Fly.io; Open launches it in a new tab. View inspects the SHA-256 signed log inline.">
        <Row title="Open terminal" sub="collaborate-asciidoc.fly.dev/terminal" right={<a className="pill-btn primary" href="https://collaborate-asciidoc.fly.dev/terminal" target="_blank" rel="noreferrer">Open</a>} />
        <Row title="Signed log" sub="SHA-256 hash-chained guild log" right={<button type="button" className="pill-btn" onClick={() => setShowLog((v) => !v)}>{showLog ? "Hide" : "View"}</button>} />
        <Row title="Fly signed log API" sub="collaborate-asciidoc.fly.dev/api/log" right={<a className="pill-btn" href="https://collaborate-asciidoc.fly.dev/api/log" target="_blank" rel="noreferrer">Open</a>} />
      </Group>
      {showLog ? (
        <Group title={`Signed Log (${events.length} events)`} footer={wf && wf.demoSandbox ? "Showing local demo sandbox hash chain. Production signed log is served on Fly." : "Live hash-chained transcript events."}>
          <div className="terminal-log-box">
            {events.length === 0 ? <Empty>No signed log events yet.</Empty> : [...events].reverse().slice(0, 30).map((e) => (
              <div className="terminal-log-row" key={e.id}>
                <strong>{e.title || e.kind}</strong>
                <span>@{e.from} · {timeLabel(e.at)}</span>
                <span className="terminal-log-hash">sha256:{e.hash.slice(0, 24)}…</span>
              </div>
            ))}
          </div>
        </Group>
      ) : null}
    </>
  );
}

export function SettingsApp({ appearance, setAppearance, onSignOut, role, ownerName, demoMode, onResetDemo }) {
  const [showAuthInfo, setShowAuthInfo] = useState(false);
  const [showInstall, setShowInstall] = useState(false);
  const [resetDone, setResetDone] = useState(false);
  return (
    <>
      <Group title="Account">
        <Row
          title={ownerName || (demoMode ? "Demo Visitor" : "Owner")}
          sub={role === "owner" ? "Guild owner" : "Public demo · interactive local sandbox"}
          right={demoMode ? <button type="button" className="pill-btn" onClick={() => setShowAuthInfo((v) => !v)}>{showAuthInfo ? "Hide" : "Owner sign-in"}</button> : null}
        />
        {demoMode && showAuthInfo ? (
          <div style={{ padding: "10px 14px", fontSize: 13, lineHeight: 1.45, color: "var(--muted)" }}>
            <p style={{ margin: "0 0 8px" }}>
              This deployment is currently running in <strong>Public Demo Mode</strong> (<code>GUILD_DEMO=1</code>). Controls, claims, tasks, and contacts run interactively in your browser session without touching the production database.
            </p>
            <p style={{ margin: 0 }}>
              To sign in with your 6-digit Owner PIN, disable <code>GUILD_DEMO</code> on your Vercel deployment or deploy your own private copy.
            </p>
          </div>
        ) : null}
        {demoMode && onResetDemo ? (
          <Row
            title="Reset demo sandbox"
            sub={resetDone ? "Sandbox state restored to defaults." : "Restore default claims, tasks, and controls."}
            right={<button type="button" className="pill-btn" onClick={() => { onResetDemo(); setResetDone(true); setTimeout(() => setResetDone(false), 2000); }}>{resetDone ? "Reset ✓" : "Reset"}</button>}
          />
        ) : null}
        {onSignOut ? <Row title="Sign out" tone="red" onClick={onSignOut} /> : null}
      </Group>
      <Group title="Appearance" footer="Saved on this device only.">
        <div className="ios-row">
          <div className="ios-row-main"><div className="ios-row-title">Theme</div></div>
          <div className="ios-seg compact" role="group" aria-label="Theme">
            {["dark", "light", "system"].map((t) => <button type="button" key={t} className={appearance.theme === t ? "active" : ""} onClick={() => setAppearance({ theme: t })}>{t}</button>)}
          </div>
        </div>
        <Toggle label="Larger text" checked={appearance.largeText} onChange={(v) => setAppearance({ largeText: v })} />
        <Toggle label="Reduce motion" checked={appearance.reduceMotion} onChange={(v) => setAppearance({ reduceMotion: v })} />
        <Toggle label="Haptics" checked={appearance.haptics} onChange={(v) => setAppearance({ haptics: v })} />
      </Group>
      <Group title="Install" footer="Runs Dev Guild full screen like a native app with no browser chrome.">
        <Row
          title="Add to Home Screen"
          sub="Opens full screen with no browser bars."
          right={<button type="button" className="pill-btn" onClick={() => setShowInstall((v) => !v)}>{showInstall ? "Hide" : "Steps"}</button>}
        />
        {showInstall ? (
          <div style={{ padding: "10px 14px", fontSize: 13, lineHeight: 1.5, color: "var(--muted)" }}>
            <p style={{ margin: "0 0 6px" }}><strong>iPhone / Safari:</strong> Tap the <strong>Share</strong> button, scroll down, and tap <strong>Add to Home Screen</strong>.</p>
            <p style={{ margin: 0 }}><strong>Android / Chrome:</strong> Open the <strong>⋮</strong> menu and tap <strong>Add to Home screen</strong> or <strong>Install app</strong>.</p>
          </div>
        ) : null}
      </Group>
    </>
  );
}

function Toggle({ label, checked, onChange }) {
  return (
    <div className="ios-row">
      <div className="ios-row-main"><div className="ios-row-title">{label}</div></div>
      <label className="ios-switch">
        <input type="checkbox" checked={!!checked} onChange={(e) => onChange(e.target.checked)} aria-label={label} />
        <span />
      </label>
    </div>
  );
}

// Chat rendering for workflow cards: interactive repository attachments.
// Tapping one opens the app that owns that piece of shared state.
const CARD_META = {
  claim: ["File claim", "orange", "claims"], release: ["Claim released", "gray", "claims"], handoff: ["Handoff", "orange", "claims"],
  task: ["Task", "green", "tasks"], task_status: ["Task update", "green", "tasks"],
  review: ["Pull request review", "blue", "reviews"], revision: ["Revision diff", "blue", "reviews"],
  approve: ["Approval evidence", "green", "reviews"], reject: ["Review evidence", "red", "reviews"],
  pause: ["Emergency pause", "orange", "runtime"], control: ["Control Center", "gray", "runtime"],
};

export function WorkflowCard({ m, onOpen }) {
  const c = m.card || {};
  const [label0, tone, app] = CARD_META[c.type] || ["Update", "gray", "audit"];
  const label = c.type === "pause" ? (c.on ? "Paused" : "Resumed") : label0;
  return (
    <button type="button" className={`task-card wf-card tone-border-${tone}`} onClick={() => onOpen && onOpen(app)} aria-label={`${label}: ${m.text}. Open ${app}`}>
      <h3>{label}{c.revision ? <span className="wf-rev">{c.revision}</span> : null}</h3>
      <p>{m.text}</p>
      <p className="meta">{m.name || m.from} · {timeLabel(m.time)} · Open {app[0].toUpperCase() + app.slice(1)} ›</p>
    </button>
  );
}
