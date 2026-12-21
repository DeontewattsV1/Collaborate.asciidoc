"use client";

// Guild apps: the home grid, Claims, Tasks, Reviews, Audit, Files, Runtime,
// Terminal and Settings screens from the "Dev Guild iOS" concept, wired to
// the real backend (/api/guild/workflow, /api/health, the Fly terminal).
import { useCallback, useEffect, useState } from "react";
import { timeLabel } from "./components";
import { applySandbox, emptySandbox, SANDBOX_KEY, sandboxView } from "../lib/sandboxWorkflow.js";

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

// useWorkflow loads and mutates the derived workflow state for one thread.
export function useWorkflow(thread, enabled) {
  const [state, setState] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const refresh = useCallback(async () => {
    if (!enabled) return;
    try {
      setState(await call(`/api/guild/workflow?thread=${encodeURIComponent(thread || "guild")}`));
      setError("");
    } catch (err) {
      setError(err.message);
    }
  }, [thread, enabled]);
  useEffect(() => { refresh(); }, [refresh]);
  const act = useCallback(async (op) => {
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
  }, [thread]);
  return { state, error, busy, refresh, act, sandbox: false };
}

// Public demo (GUILD_DEMO=1) cannot mutate the server. These controls persist
// on the device and are labeled as a sandbox everywhere they show up.
export function useSandboxWorkflow(enabled) {
  const [state, setState] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const refresh = useCallback(async () => {
    if (!enabled) return;
    try {
      const raw = window.localStorage.getItem(SANDBOX_KEY);
      const saved = raw ? JSON.parse(raw) : emptySandbox();
      setState(sandboxView(saved));
      setError("");
    } catch {
      setState(sandboxView(emptySandbox()));
    }
  }, [enabled]);
  useEffect(() => { refresh(); }, [refresh]);
  const act = useCallback(async (op) => {
    setBusy(true);
    try {
      const raw = window.localStorage.getItem(SANDBOX_KEY);
      const saved = raw ? JSON.parse(raw) : emptySandbox();
      const next = applySandbox(saved, op, new Date().toISOString());
      window.localStorage.setItem(SANDBOX_KEY, JSON.stringify(next));
      setState(sandboxView(next));
      setError("");
      return true;
    } catch (err) {
      setError(err.message || "The sandbox could not apply that.");
      return false;
    } finally {
      setBusy(false);
    }
  }, []);
  return { state, error, busy, refresh, act, sandbox: true };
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

export function ReviewsApp({ wf, agents, role, readOnly, sandboxOwner = false }) {
  const [title, setTitle] = useState("");
  const [author, setAuthor] = useState("");
  const [revision, setRevision] = useState("");
  const [path, setPath] = useState("");
  const [newRev, setNewRev] = useState({});
  const s = wf.state;
  const reviews = s ? [...s.reviews].reverse() : [];
  const owner = role === "owner" || sandboxOwner;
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
        <Row title="Signed terminal log" sub="agentterm /api/verify on Fly" right={<a className="pill-btn" href="/api/verify" target="_blank" rel="noreferrer">Open</a>} />
      </Group>
      <Group title="Events">
        {events.length ? events.slice(0, 60).map((e) => <Row key={e.id} title={e.title || e.kind} sub={`${e.kind} · @${e.from} · ${timeLabel(e.at)} · ${e.hash.slice(0, 10)}`} />) : <Empty>No events yet.</Empty>}
      </Group>
    </>
  );
}

export function FilesApp({ wf, uploadsNote, sandbox = false }) {
  const files = (wf.state && wf.state.files) || [];
  const [local, setLocal] = useState([]);
  const [note, setNote] = useState("");
  async function onPick(e) {
    const file = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!file) return;
    const url = file.type.startsWith("image/") ? URL.createObjectURL(file) : "";
    setLocal((prev) => [{ name: file.name, url, type: file.type, size: file.size }, ...prev].slice(0, 8));
    if (sandbox && wf && wf.act) {
      const ok = await wf.act({ op: "file", name: file.name, size: file.size, type: file.type || "file" });
      setNote(ok ? `Previewing ${file.name} in the demo sandbox.` : "Could not preview that file.");
    } else {
      setNote(`Previewing ${file.name} on this device. Use + in Messages to upload it into the guild.`);
    }
  }
  return (
    <Group title={`Files in this chat (${files.length + local.length})`} footer={sandbox ? "Demo sandbox: previews stay on this device. Nothing is uploaded or scanned." : uploadsNote}>
      <label className="ios-row tappable file-pick">
        <div className="ios-row-main">
          <div className="ios-row-title">Preview a file</div>
          <div className="ios-row-sub">{note || "Choose an image, PDF, or text file. You will see it here."}</div>
        </div>
        <input type="file" accept="image/*,.pdf,.txt,.md,.json" aria-label="Preview a file" onChange={onPick} />
      </label>
      {local.map((f) => (
        <div className="ios-row" key={`local-${f.name}-${f.size}`}>
          <div className="ios-row-main">
            <div className="ios-row-title">{f.name}</div>
            <div className="ios-row-sub">{f.type || "file"} · {f.size} bytes · this device</div>
            {f.url ? <img className="file-preview" alt="" src={f.url} /> : null}
          </div>
        </div>
      ))}
      {files.length ? files.map((f, i) => <Row key={`${f.messageId}-${i}`} title={f.name} sub={`${f.sender} · ${f.sandbox ? "sandbox preview · " : ""}${timeLabel(f.at)}`} />) : local.length ? null : <Empty>No attachments yet. Use Preview a file, or + in the composer once you are in your own guild.</Empty>}
    </Group>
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
          right={role === "owner" || (s && s.sandbox) ? (
            <label className="ios-switch">
              <input type="checkbox" checked={!!(s && s.paused)} disabled={!s || wf.busy} onChange={(e) => { const on = e.target.checked; if (!on || window.confirm("Turn on the emergency pause? New claims, tasks and reviews will be refused.")) wf.act({ op: "pause", on }); }} aria-label="Emergency pause" />
              <span />
            </label>
          ) : <Badge status={s && s.paused ? "paused" : "active"} />} />
      </Group>
    </>
  );
}

const FLY_TERMINAL = "https://collaborate-asciidoc.fly.dev/terminal";
const FLY_LOG = "https://collaborate-asciidoc.fly.dev/api/log";

export function TerminalApp() {
  const [notice, setNotice] = useState("");
  function openExternal(url, label) {
    const opened = window.open(url, "_blank", "noopener,noreferrer");
    setNotice(opened ? `Opened ${label} in a new tab.` : `The browser blocked a new tab. Copy this link: ${url}`);
  }
  return (
    <Group title="Agent terminal" footer="The terminal and signed log live on Fly. This page only opens them. The public demo does not run a shell.">
      <Row title="Open terminal" sub="collaborate-asciidoc.fly.dev/terminal" right={<button type="button" className="pill-btn primary" onClick={() => openExternal(FLY_TERMINAL, "the terminal")}>Open</button>} />
      <Row title="Signed log" sub="collaborate-asciidoc.fly.dev/api/log" right={<button type="button" className="pill-btn" onClick={() => openExternal(FLY_LOG, "the signed log")}>View</button>} />
      {notice ? <Row title="Status" sub={notice} /> : <Empty>Tap Open or View. A new tab is the terminal host, not this demo.</Empty>}
    </Group>
  );
}

export function SettingsApp({ appearance, setAppearance, onSignOut, role, ownerName, sandbox = false, sandboxRole = "visitor", onSandboxRole }) {
  const [saved, setSaved] = useState("");
  useEffect(() => {
    const onPrompt = (event) => {
      event.preventDefault();
      window.__devGuildInstallPrompt = event;
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);
  const [installHelp, setInstallHelp] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  function patch(next) {
    setAppearance(next);
    setSaved("Saved on this device.");
  }
  async function addToHome() {
    const promptEvent = window.__devGuildInstallPrompt;
    if (promptEvent && promptEvent.prompt) {
      promptEvent.prompt();
      setInstallHelp(false);
      setSaved("Install prompt opened.");
      return;
    }
    setInstallHelp(true);
    setSaved("Follow the Safari steps below. This demo cannot install itself.");
  }
  const signed = sandbox ? (sandboxRole === "owner" ? "Sandbox owner on this device" : "Signed in as demo") : (role === "owner" ? "Guild owner" : `Signed in as ${role}`);
  return (
    <>
      <Group title="Account" footer={sandbox ? "Owner PIN sign-in is off in the public demo, so the live guild cannot be changed. Switching here only changes this device's sandbox." : ""}>
        <Row title={ownerName || "You"} sub={signed} onClick={() => setAccountOpen((v) => !v)} />
        {accountOpen && sandbox ? (
          <>
            <Row title="Stay a visitor" sub="Sandbox controls still work. Approvals stay hidden." onClick={() => { onSandboxRole && onSandboxRole("visitor"); setSaved("This device is a visitor."); }} />
            <Row title="Preview as sandbox owner" sub="Shows owner-only sandbox actions. Nothing is sent to the server." onClick={() => { onSandboxRole && onSandboxRole("owner"); setSaved("Sandbox owner on this device."); }} />
          </>
        ) : null}
        {onSignOut ? <Row title="Sign out" tone="red" onClick={onSignOut} /> : null}
        {saved ? <Row title="Saved" sub={saved} /> : null}
      </Group>
      <Group title="Appearance" footer="Saved on this device only.">
        <div className="ios-row">
          <div className="ios-row-main"><div className="ios-row-title">Theme</div><div className="ios-row-sub">{appearance.theme}</div></div>
          <div className="ios-seg compact" role="group" aria-label="Theme">
            {["dark", "light", "system"].map((t) => <button type="button" key={t} className={appearance.theme === t ? "active" : ""} aria-pressed={appearance.theme === t} onClick={() => patch({ theme: t })}>{t}</button>)}
          </div>
        </div>
        <Toggle label="Larger text" checked={appearance.largeText} onChange={(v) => patch({ largeText: v })} />
        <Toggle label="Reduce motion" checked={appearance.reduceMotion} onChange={(v) => patch({ reduceMotion: v })} />
        <Toggle label="Haptics" checked={appearance.haptics} onChange={(v) => patch({ haptics: v })} />
      </Group>
      <Group title="Install" footer={installHelp ? "In Safari: tap Share, then Add to Home Screen. The app then opens full screen." : "Adds Dev Guild to your home screen when the browser allows it."}>
        <Row title="Add to Home Screen" sub={installHelp ? "Safari steps are in the note under this list." : "Opens the install prompt, or shows the Safari steps."} onClick={addToHome} />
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
