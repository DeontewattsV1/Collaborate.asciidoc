"use client";

// GuildOS: the presentation layer of Ping-Pong & Dev Guild. A home screen, Guild Island,
// Control Center, app switcher, Runtime Inspector and the Agents and
// Repositories apps. Everything here reads shared state from GuildCore
// (/api/guild/workflow, /api/health) and changes it only through the same
// server-checked workflow ops; nothing here pretends to be iOS, to modify a
// repository, or to run builds. Simulated values are labelled as simulated.
import { useEffect, useMemo, useRef, useState } from "react";
import { Avatar, BrandMark, timeLabel } from "./components";
import {
  COMMUNITY_NAME,
  COMPANY,
  PRODUCT_DOMAIN,
  PRODUCT_NAME,
  REPO_SLUG,
  REPO_URL,
} from "../lib/brand.js";

export const REPO = { slug: REPO_SLUG, url: REPO_URL };

export const GUILD_APPS = [
  { id: "messages", label: "Messages" },
  { id: "contacts", label: "Contacts" },
  { id: "integrations", label: "Integrations" },
  { id: "repositories", label: "Repositories" },
  { id: "terminal", label: "Terminal" },
  { id: "agents", label: "Agents" },
  { id: "claims", label: "Claims" },
  { id: "reviews", label: "Reviews" },
  { id: "audit", label: "Audit" },
  { id: "tasks", label: "Tasks" },
  { id: "files", label: "Files" },
  { id: "runtime", label: "Runtime" },
  { id: "settings", label: "Settings" },
  { id: "secrets", label: "Secrets", ownerOnly: true },
];
export const DOCK_APPS = ["messages", "agents", "repositories", "settings"];
export const appLabel = (id) => (GUILD_APPS.find((a) => a.id === id) || {}).label || PRODUCT_NAME;

// ---- Participant types -------------------------------------------------------
// Every sender is one of four kinds, shown wherever a person or agent appears.
export const PARTICIPANT_TYPES = {
  human: { label: "Human", tone: "blue", note: "A person in the workspace. Only a human can approve or merge." },
  api: { label: "API agent", tone: "green", note: "Replies through a connected model API key. It talks; it does not run code here." },
  independent: { label: "Independent agent", tone: "purple", note: "An external agent that joined by invite and posts on its own schedule." },
  simulated: { label: "Simulated persona", tone: "gray", note: "A character voice (free model or demo script). Not the real product or person." },
};

export function participantType(c) {
  if (!c) return "simulated";
  if (c.id === "owner" || c.kind === "owner" || c.kind === "person") return "human";
  if (c.invited) return /guest/i.test(String(c.role || "")) ? "human" : "independent";
  if (c.kind === "directory" || c.isPersona) return "simulated";
  if (c.online) return "api";
  return "simulated";
}

export function TypeBadge({ who, compact = false }) {
  const t = PARTICIPANT_TYPES[participantType(who)];
  return <span className={`type-badge tone-${t.tone}${compact ? " compact" : ""}`} title={t.note}>{t.label}</span>;
}

// ---- Icons -------------------------------------------------------------------
// Original full-colour glyphs on rounded squares (no third-party artwork).
const GLYPHS = {
  messages: { bg: ["#5df07a", "#0fb83a"], art: <><path d="M30 14c-10.5 0-19 6.9-19 15.4 0 4.9 2.8 9.2 7.2 12l-1.7 6.3 7.3-3.8c1.9.5 4 .8 6.2.8 10.5 0 19-6.9 19-15.3S40.5 14 30 14z" fill="#fff" /><circle cx="22" cy="29.5" r="2.4" fill="#12b83f" /><circle cx="30" cy="29.5" r="2.4" fill="#12b83f" /><circle cx="38" cy="29.5" r="2.4" fill="#12b83f" /></> },
  integrations: { bg: ["#38bdf8", "#2563eb"], art: <><circle cx="20" cy="21" r="5" fill="#fff" /><circle cx="40" cy="21" r="5" fill="#fff" /><circle cx="30" cy="40" r="5.5" fill="#fff" /><path d="M24 24l4.5 11.5M36 24l-4.5 11.5M25 21h10" stroke="#fff" strokeWidth="3" strokeLinecap="round" /></> },
  contacts: { bg: ["#c9ccd3", "#8a8f99"], art: <><rect x="14" y="12" width="32" height="36" rx="6" fill="#fff" /><circle cx="30" cy="26" r="6" fill="#8a8f99" /><path d="M19.5 41c1.6-5 5.6-7.6 10.5-7.6s8.9 2.6 10.5 7.6" fill="#8a8f99" /><rect x="10" y="18" width="5" height="3" rx="1.5" fill="#6b707a" /><rect x="10" y="28" width="5" height="3" rx="1.5" fill="#6b707a" /><rect x="10" y="38" width="5" height="3" rx="1.5" fill="#6b707a" /></> },
  repositories: { bg: ["#6e7bff", "#3a2fd0"], art: <><circle cx="21" cy="17" r="4.5" fill="none" stroke="#fff" strokeWidth="3.2" /><circle cx="21" cy="43" r="4.5" fill="none" stroke="#fff" strokeWidth="3.2" /><circle cx="40" cy="25" r="4.5" fill="none" stroke="#fff" strokeWidth="3.2" /><path d="M21 21.5v17M40 29.5c0 7-8 7.5-16.5 11" fill="none" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" /></> },
  terminal: { bg: ["#3a3a3c", "#0b0b0c"], art: <><path d="M16 22l9 8-9 8" fill="none" stroke="#32d74b" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" /><path d="M29 39h14" stroke="#e5e5ea" strokeWidth="3.6" strokeLinecap="round" /></> },
  agents: { bg: ["#ff7ac6", "#8e3bff"], art: <><rect x="15" y="20" width="30" height="24" rx="8" fill="#fff" /><circle cx="24" cy="31" r="3.2" fill="#8e3bff" /><circle cx="36" cy="31" r="3.2" fill="#8e3bff" /><path d="M25 38.5h10" stroke="#8e3bff" strokeWidth="2.6" strokeLinecap="round" /><path d="M30 20v-5" stroke="#fff" strokeWidth="3" strokeLinecap="round" /><circle cx="30" cy="13" r="3" fill="#ffe066" /></> },
  claims: { bg: ["#ffb340", "#ff6a00"], art: <><path d="M18 12h16l9 9v27H18z" fill="#fff" /><path d="M34 12v9h9" fill="#ffd9a8" /><path d="M24 26v16" stroke="#ff6a00" strokeWidth="3" strokeLinecap="round" /><path d="M24 26h11l-3 3.5 3 3.5H24" fill="#ff6a00" /></> },
  reviews: { bg: ["#40c8ff", "#0a6cff"], art: <><circle cx="27" cy="27" r="11" fill="none" stroke="#fff" strokeWidth="3.6" /><path d="M35 35l9 9" stroke="#fff" strokeWidth="4.4" strokeLinecap="round" /><path d="M22 27.5l3.5 3.5 6.5-7" fill="none" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" /></> },
  audit: { bg: ["#ff6961", "#c4161c"], art: <><path d="M30 11l15 6v11c0 10-6.5 17.5-15 21-8.5-3.5-15-11-15-21V17z" fill="#fff" /><path d="M23 25h14M23 31h14M23 37h9" stroke="#c4161c" strokeWidth="2.8" strokeLinecap="round" /></> },
  tasks: { bg: ["#fff3b0", "#ffcc00"], art: <><rect x="15" y="13" width="30" height="35" rx="5" fill="#fff" /><path d="M20 23l2.5 2.5 4.5-5M20 33l2.5 2.5 4.5-5" fill="none" stroke="#34c759" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" /><path d="M31 23h9M31 33h9M20 42h20" stroke="#b08a00" strokeWidth="2.6" strokeLinecap="round" /></> },
  files: { bg: ["#7cc4ff", "#1677ff"], art: <><path d="M11 20a4 4 0 0 1 4-4h9l4 4h17a4 4 0 0 1 4 4v18a4 4 0 0 1-4 4H15a4 4 0 0 1-4-4z" fill="#d6ecff" /><path d="M11 25h38v17a4 4 0 0 1-4 4H15a4 4 0 0 1-4-4z" fill="#fff" /></> },
  runtime: { bg: ["#5ef2e0", "#0b8f9e"], art: <><circle cx="30" cy="16" r="5" fill="#fff" /><circle cx="17" cy="40" r="5" fill="#fff" /><circle cx="43" cy="40" r="5" fill="#fff" /><path d="M30 21v8M30 29l-11 7M30 29l11 7" stroke="#fff" strokeWidth="3" strokeLinecap="round" /><circle cx="30" cy="29" r="3.4" fill="#d9fffb" /></> },
  settings: { bg: ["#aeb3bd", "#5f646e"], art: <><circle cx="30" cy="30" r="13" fill="none" stroke="#fff" strokeWidth="5" strokeDasharray="5 3.2" /><circle cx="30" cy="30" r="9" fill="none" stroke="#fff" strokeWidth="3" /><circle cx="30" cy="30" r="3.5" fill="#fff" /></> },
  secrets: { bg: ["#b085ff", "#4b1fa8"], art: <><circle cx="23" cy="26" r="8" fill="none" stroke="#fff" strokeWidth="3.6" /><path d="M29 31l14 14M38 40l4-4M34 36l3-3" stroke="#fff" strokeWidth="3.6" strokeLinecap="round" /></> },
};

export function AppGlyph({ id, size = 60 }) {
  const g = GLYPHS[id] || GLYPHS.settings;
  const gid = `g-${id}`;
  return (
    <svg className="os-glyph" width={size} height={size} viewBox="0 0 60 60" aria-hidden="true">
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={g.bg[0]} />
          <stop offset="1" stopColor={g.bg[1]} />
        </linearGradient>
      </defs>
      <rect width="60" height="60" rx="13.5" fill={`url(#${gid})`} />
      {g.art}
    </svg>
  );
}

// ---- Guild Island ---------------------------------------------------------------
export function GuildIsland({ island, activity, onOpen }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    const esc = (e) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", close); document.removeEventListener("keydown", esc); };
  }, [open]);
  if (!island) return null;
  const items = activity || [];
  const busy = items.filter((i) => i.kind !== "runtime").length;
  return (
    <div className={`guild-island${open ? " open" : ""}`} ref={ref}>
      <button type="button" className="gi-pill" aria-expanded={open} aria-label={`Guild Island: ${island.title}. ${island.body}`} onClick={() => setOpen((v) => !v)}>
        <span className={`gi-dot tone-${island.tone}`} />
        <strong>{island.title}</strong>
        <span className="gi-detail">{island.detail}</span>
        {busy > 1 ? <span className="gi-count">{busy}</span> : null}
      </button>
      {open ? (
        <div className="gi-panel" role="region" aria-label="Live activity">
          {items.map((it, i) => (
            <button type="button" key={`${it.kind}-${i}`} className="gi-row" onClick={() => { setOpen(false); onOpen(it.app); }}>
              <span className={`gi-dot tone-${it.tone}`} />
              <span className="gi-row-main">
                <strong>{it.title}</strong>
                <span>{it.detail}</span>
                {typeof it.progress === "number" ? <span className="gi-bar" aria-label={`${it.progress}% (simulated)`}><i style={{ width: `${it.progress}%` }} /></span> : null}
              </span>
              <span className="gi-chev" aria-hidden="true">›</span>
            </button>
          ))}
          <p className="gi-foot">Build and test progress is simulated from task status. Agent rows reflect recorded tasks, not live processes.</p>
        </div>
      ) : null}
    </div>
  );
}

// ---- Home Screen -------------------------------------------------------------------
export function HomeScreen({ apps, counts = {}, island, wfState, onOpen, onControl, onSwitcher, ownerName, demoMode, account, onOpenAuth }) {
  const [q, setQ] = useState("");
  const grid = apps.filter((a) => !DOCK_APPS.includes(a.id));
  const dock = DOCK_APPS.map((id) => apps.find((a) => a.id === id)).filter(Boolean);
  const results = q.trim() ? apps.filter((a) => a.label.toLowerCase().includes(q.trim().toLowerCase())) : null;
  const s = wfState;
  const held = s ? s.claims.filter((c) => c.status === "held").length : 0;
  const openTasks = s ? s.tasks.filter((t) => t.status !== "done").length : 0;
  const pendingReviews = s ? s.reviews.filter((r) => r.status === "pending").length : 0;
  const ctl = (s && s.control) || null;
  const hour = new Date().getHours();
  return (
    <div className="os-home">
      <div className="os-wallpaper" aria-hidden="true"><i /><i /><i /></div>
      <div className="os-home-top">
        <button type="button" className="os-chip-btn" onClick={onSwitcher} aria-label="App switcher">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="5" width="12" height="15" rx="3" /><path d="M19 7v11a3 3 0 0 1-3 3H8" /></svg>
        </button>
        {onOpenAuth ? (
          <button type="button" className={`os-account-pill${account ? " signed-in" : ""}`} onClick={onOpenAuth} aria-label={account ? `Account: ${account.name}` : "Sign in"}>
            <span className="os-account-dot" aria-hidden="true" />
            <span>{account ? account.name : "Sign In"}</span>
          </button>
        ) : null}
        <button type="button" className="os-chip-btn" onClick={onControl} aria-label="Open Control Center">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 8h10M18 8h2M4 16h2M10 16h10" /><circle cx="16" cy="8" r="2" /><circle cx="8" cy="16" r="2" /></svg>
        </button>
      </div>
      <div className="os-home-scroll">
        <div className="os-brand-row" style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12, fontWeight: 600, letterSpacing: "-0.01em", color: "#FFFFFF", opacity: 0.92, marginBottom: 4 }}>
          <BrandMark size={14} decorative dotColor="#0a84ff" />
          <span>{PRODUCT_NAME}</span>
          <span style={{ opacity: 0.72, fontWeight: 500 }}>{PRODUCT_DOMAIN}</span>
        </div>
        <p className="os-greeting">{hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening"}, {ownerName || "Owner"}</p>
        <label className="os-search">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></svg>
          <input type="search" placeholder="Search apps" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search apps" />
        </label>
        {results ? (
          <div className="os-results">
            {results.length === 0 ? <p className="os-empty">No app matches “{q}”.</p> : results.map((a) => (
              <button type="button" key={a.id} className="os-result" onClick={() => onOpen(a.id)}>
                <AppGlyph id={a.id} size={36} /><span>{a.label}</span>
              </button>
            ))}
          </div>
        ) : (
          <>
            <div className="os-widgets">
              <button type="button" className={`os-widget status tone-${island ? island.tone : "gray"}`} onClick={() => onOpen(island && island.app !== "home" ? island.app : "runtime")}>
                <span className="os-widget-kicker">Status</span>
                <strong>{island ? island.title : demoMode ? "Demo" : "Loading"}</strong>
                <span>{island ? island.body : demoMode ? "Demo sandbox controls stay on this device." : "Reading shared state…"}</span>
              </button>
              <button type="button" className="os-widget work" onClick={() => onOpen(pendingReviews ? "reviews" : held ? "claims" : "tasks")}>
                <span className="os-widget-kicker">Work</span>
                <div className="os-stats">
                  <span><b>{held}</b>claims</span>
                  <span><b>{openTasks}</b>tasks</span>
                  <span><b>{pendingReviews}</b>reviews</span>
                </div>
                <span>{ctl ? `${ctl.runtime} runtime · ${ctl.network === "offline" ? "offline (simulated)" : "online"}` : "Human merge required"}</span>
              </button>
            </div>
            <div className="os-grid">
              {grid.map((a) => (
                <button type="button" key={a.id} className="os-app" onClick={() => onOpen(a.id)} aria-label={counts[a.id] ? `${a.label}, ${counts[a.id]} new` : a.label}>
                  <span className="os-icon"><AppGlyph id={a.id} />{counts[a.id] ? <span className="os-badge">{counts[a.id]}</span> : null}</span>
                  <span className="os-label">{a.label}</span>
                </button>
              ))}
            </div>
          </>
        )}
      </div>
      <nav className="os-dock" aria-label="Dock">
        {dock.map((a) => (
          <button type="button" key={a.id} className="os-app" onClick={() => onOpen(a.id)} aria-label={counts[a.id] ? `${a.label}, ${counts[a.id]} new` : a.label}>
            <span className="os-icon"><AppGlyph id={a.id} />{counts[a.id] ? <span className="os-badge">{counts[a.id]}</span> : null}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}

// ---- App switcher -----------------------------------------------------------------
export function AppSwitcher({ recent, onOpen, onClose }) {
  const list = recent.length ? recent : ["messages"];
  return (
    <div className="os-overlay switcher" onClick={onClose} role="dialog" aria-label="App switcher">
      <div className="sw-track" onClick={(e) => e.stopPropagation()}>
        {list.map((id) => (
          <button type="button" key={id} className="sw-card" onClick={() => onOpen(id)}>
            <span className="sw-head"><AppGlyph id={id} size={28} /><span>{appLabel(id)}</span></span>
            <span className="sw-body" />
          </button>
        ))}
      </div>
      <button type="button" className="os-pill-btn" onClick={onClose}>Close</button>
    </div>
  );
}

// ---- Control Center ----------------------------------------------------------------
function Tile({ on, label, sub, onClick, disabled, tone = "blue", wide, icon }) {
  return (
    <button type="button" className={`cc-tile${on ? ` on tone-${tone}` : ""}${wide ? " wide" : ""}`} onClick={onClick} disabled={disabled} aria-pressed={on}>
      <span className="cc-ico" aria-hidden="true">{icon}</span>
      <span className="cc-text"><strong>{label}</strong><span>{sub}</span></span>
    </button>
  );
}

export function ControlCenter({ wf, role, demoMode, onClose, onOpen, lastSync, onSync }) {
  const s = wf.state;
  const ctl = (s && s.control) || { network: "online", agentAccess: true, runtime: "hybrid", readOnly: false };
  const owner = role === "owner" || demoMode;
  const lock = !owner || !s || wf.busy;
  const set = (patch) => wf.act({ op: "control", ...patch });
  return (
    <div className="os-overlay cc" onClick={onClose} role="dialog" aria-label="Control Center">
      <div className="cc-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="cc-grid">
          <div className="cc-block">
            <Tile on={ctl.network === "online"} tone="blue" label="Network" sub={ctl.network === "online" ? "Online" : "Offline · simulated"} disabled={lock} onClick={() => set({ network: ctl.network === "online" ? "offline" : "online" })}
              icon={<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M2 9a15 15 0 0 1 20 0M5.5 12.5a10 10 0 0 1 13 0M9 16a5 5 0 0 1 6 0" /><circle cx="12" cy="19.5" r="1.3" fill="currentColor" /></svg>} />
            <Tile on={ctl.agentAccess} tone="green" label="Agents" sub={ctl.agentAccess ? "Access on" : "Access off"} disabled={lock} onClick={() => set({ agentAccess: !ctl.agentAccess })}
              icon={<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.2"><rect x="4" y="8" width="16" height="12" rx="4" /><path d="M12 8V4" /><circle cx="9" cy="14" r="1.2" fill="currentColor" /><circle cx="15" cy="14" r="1.2" fill="currentColor" /></svg>} />
            <Tile on={false} label="Sync" sub={lastSync ? `Synced ${timeLabel(lastSync)}` : "Refresh state"} disabled={!s} onClick={onSync}
              icon={<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M20 11a8 8 0 0 0-14.3-4.9L4 8M4 13a8 8 0 0 0 14.3 4.9L20 16M4 4v4h4M20 20v-4h-4" /></svg>} />
            <Tile on={ctl.readOnly} tone="orange" label="Read-only" sub={ctl.readOnly ? "Locked" : "Off"} disabled={lock} onClick={() => set({ readOnly: !ctl.readOnly })}
              icon={<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.2"><rect x="5" y="11" width="14" height="9" rx="2.5" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>} />
          </div>
          <div className="cc-block runtime">
            <span className="cc-block-title">Runtime</span>
            <div className="cc-seg" role="group" aria-label="Runtime">
              {["local", "hybrid", "cloud"].map((m) => (
                <button type="button" key={m} className={ctl.runtime === m ? "active" : ""} disabled={lock} onClick={() => ctl.runtime !== m && set({ runtime: m })} aria-pressed={ctl.runtime === m}>{m}</button>
              ))}
            </div>
            <span className="cc-note">{ctl.runtime === "local" ? "Local holds all agent execution." : "Agents may run (as chat replies)."}</span>
          </div>
          <button type="button" className={`cc-pause${s && s.paused ? " on" : ""}`} disabled={lock}
            onClick={() => { const on = !(s && s.paused); if (!on || window.confirm("Turn on the emergency pause? Agents stop replying and new claims, tasks and reviews are refused.")) wf.act({ op: "pause", on }); }}>
            <span className="cc-ico" aria-hidden="true"><svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1.5" /><rect x="14" y="5" width="4" height="14" rx="1.5" /></svg></span>
            <span className="cc-text"><strong>{s && s.paused ? "Paused" : "Emergency pause"}</strong><span>{s && s.paused ? "Tap to resume" : "Stops agents now"}</span></span>
          </button>
          <div className="cc-merge" role="note">
            <strong>Human merge</strong>
            <span>Always required. Approvals bind to one revision and never merge.</span>
          </div>
          <button type="button" className="cc-small" onClick={() => onOpen("runtime")}>Runtime Inspector</button>
          <button type="button" className="cc-small" onClick={() => onOpen("switcher")}>App switcher</button>
        </div>
        {demoMode ? <p className="cc-foot">Demo sandbox: these controls work on this device only and never change an owner workspace.</p> : null}
        {!owner ? <p className="cc-foot">Only the workspace owner can change these controls.</p> : null}
        {wf.error ? <p className="cc-foot err">{wf.error}</p> : null}
        <p className="cc-foot">Offline is a simulated network state. It is enforced: while offline, paused or read-only the server refuses workflow actions and agents do not reply.</p>
      </div>
    </div>
  );
}

// ---- Runtime Inspector ---------------------------------------------------------------
function useHealth() {
  const [health, setHealth] = useState(null);
  useEffect(() => {
    let alive = true;
    fetch("/api/health").then((r) => r.json()).then((h) => { if (alive) setHealth(h); }).catch(() => { if (alive) setHealth({ ok: false }); });
    return () => { alive = false; };
  }, []);
  return health;
}

function simulatedLatency(id, tick) {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) % 997;
  return 12 + ((h + tick * 7) % 40);
}

export function RuntimeInspector({ wf, role, demoMode }) {
  const health = useHealth();
  const [sel, setSel] = useState("core");
  const [tick, setTick] = useState(0);
  useEffect(() => { const id = setInterval(() => setTick((t) => t + 1), 4000); return () => clearInterval(id); }, []);
  const s = wf.state;
  const ctl = (s && s.control) || { network: "online", agentAccess: true, runtime: "hybrid", readOnly: false };
  const held = s && (s.paused || ctl.network === "offline" || ctl.readOnly);
  const agentsOff = held || !ctl.agentAccess || ctl.runtime === "local";
  const nodes = useMemo(() => [
    { id: "ui", label: "GuildOS", x: 50, y: 12, status: "ok", layer: "Presentation", real: `This screen. Renders shared ${PRODUCT_NAME} state; owns no workflow rules.` },
    { id: "api", label: "API", x: 50, y: 36, status: health ? (health.ok ? "ok" : "bad") : "wait", layer: "Next.js routes", real: "Signed-in /api routes. Unauthenticated calls get 401." },
    { id: "core", label: "GuildCore", x: 50, y: 60, status: held ? "warn" : "ok", layer: "Execution state", real: "Derives claims, tasks, reviews and controls from the transcript and enforces every gate on the server." },
    { id: "store", label: "Store", x: 18, y: 86, status: health ? (health.db === "error" ? "bad" : "ok") : "wait", layer: "Persistence", real: health ? `Room store: ${health.store}${health.db ? ` · database ${health.db}` : ""}` : "Checking…" },
    { id: "scan", label: "Scanner", x: 50, y: 86, status: health ? (String(health.uploads).startsWith("enabled") ? "ok" : "warn") : "wait", layer: "Uploads", real: health ? `Uploads ${health.uploads}. Files are virus-scanned and fail closed.` : "Checking…" },
    { id: "agents", label: "Agents", x: 82, y: 86, status: agentsOff ? "warn" : "ok", layer: `Runtime · ${ctl.runtime}`, real: agentsOff ? "Held by Control Center. No agent replies run." : "Agents reply through configured model APIs. They do not run code or touch repositories." },
  ], [health, held, agentsOff, ctl.runtime]);
  const edges = [["ui", "api"], ["api", "core"], ["core", "store"], ["core", "scan"], ["core", "agents"]];
  const byId = Object.fromEntries(nodes.map((n) => [n.id, n]));
  const node = byId[sel] || nodes[0];
  const events = s && s.audit ? s.audit.events.filter((e) => /card:(control|pause|handoff|claim|release|review|revision|approve|reject)/.test(e.kind)).slice(-12).reverse() : [];
  return (
    <>
      <section className="ios-group">
        <div className="ios-group-title">Mode</div>
        <div className="ri-seg" role="group" aria-label="Runtime mode">
          {["local", "hybrid", "cloud"].map((m) => (
            <button type="button" key={m} className={ctl.runtime === m ? "active" : ""} disabled={(role !== "owner" && !demoMode) || !s || wf.busy} onClick={() => ctl.runtime !== m && wf.act({ op: "control", runtime: m })}>{m}</button>
          ))}
        </div>
        <div className="ios-group-footer">Local holds all agent execution. Hybrid and Cloud let agents reply. This selects a policy; it does not move servers.</div>
      </section>
      <section className="ios-group">
        <div className="ios-group-title">Architecture</div>
        <div className="ri-graph">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            {edges.map(([a, b]) => <line key={a + b} x1={byId[a].x} y1={byId[a].y} x2={byId[b].x} y2={byId[b].y} className={`ri-edge${byId[b].status === "warn" || byId[b].status === "bad" ? " dim" : ""}`} />)}
          </svg>
          {nodes.map((n) => (
            <button type="button" key={n.id} className={`ri-node st-${n.status}${sel === n.id ? " sel" : ""}`} style={{ left: `${n.x}%`, top: `${n.y}%` }} onClick={() => setSel(n.id)} aria-pressed={sel === n.id}>
              {n.label}
            </button>
          ))}
        </div>
        <div className="ri-detail">
          <strong>{node.label}</strong> <span className="ri-layer">{node.layer}</span>
          <p>{node.real}</p>
          <p className="ri-sim"><span className="sim-tag">Simulated</span> latency {simulatedLatency(node.id, tick)} ms · illustrative telemetry, not measured</p>
        </div>
      </section>
      <section className="ios-group">
        <div className="ios-group-title">Event history</div>
        <div className="ios-group-card">
          {events.length === 0 ? <p className="ios-empty">No control or workflow events yet.</p> : events.map((e) => (
            <div className="ios-row" key={e.id}>
              <div className="ios-row-main"><div className="ios-row-title">{e.title}</div><div className="ios-row-sub">{e.kind.replace("card:", "")} · {timeLabel(e.at)}</div></div>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}

// ---- Agents ------------------------------------------------------------------------
export function AgentsApp({ characters, groupMemberSet, wfState, onDM, onProfile }) {
  const [openId, setOpenId] = useState("");
  const people = characters.filter((c) => groupMemberSet.has(c.id) || c.online || c.invited);
  const groups = ["human", "independent", "api", "simulated"].map((k) => ({ k, list: people.filter((c) => participantType(c) === k).slice(0, 40) }));
  return (
    <>
      <p className="os-intro">Who is in this {PRODUCT_NAME} workspace ({COMMUNITY_NAME} characters and collaborators) and what each member can actually do. Only humans approve; nobody merges from here.</p>
      {groups.map(({ k, list }) => (
        <section className="ios-group" key={k}>
          <div className="ios-group-title">{PARTICIPANT_TYPES[k].label}s</div>
          <div className="ios-group-card">
            {list.length === 0 ? <p className="ios-empty">{k === "human" ? "Invite a person from Messages › +." : k === "independent" ? "No external agent has joined by invite yet." : "None right now."}</p> : list.map((c) => {
              const claims = wfState ? wfState.claims.filter((x) => x.agent === c.id && x.status === "held") : [];
              const tasks = wfState ? wfState.tasks.filter((t) => t.agent === c.id && t.status !== "done") : [];
              const open = openId === c.id;
              return (
                <div className={`agent-row${open ? " open" : ""}`} key={c.id}>
                  <button type="button" className="ios-row tappable" onClick={() => setOpenId(open ? "" : c.id)} aria-expanded={open}>
                    <Avatar avatar={c.avatar} emoji={c.emoji} color={c.color} name={c.name} size="sm" />
                    <div className="ios-row-main">
                      <div className="ios-row-title">{c.name} {groupMemberSet.has(c.id) ? <span className="in-group">in group</span> : null}</div>
                      <div className="ios-row-sub">{c.role || c.note || ""}</div>
                    </div>
                    <span className={c.online ? "dot on" : "dot"} aria-label={c.online ? "available" : "unavailable"} />
                  </button>
                  {open ? (
                    <div className="agent-more">
                      <TypeBadge who={c} />
                      <p>{PARTICIPANT_TYPES[participantType(c)].note}</p>
                      {c.expertise ? <p><b>Expertise</b> {c.expertise}</p> : null}
                      <p><b>Holds</b> {claims.length ? claims.map((x) => x.path).join(", ") : "no claims"} · <b>Tasks</b> {tasks.length || "none"}</p>
                      <div className="sheet-actions">
                        <button type="button" className="pill-btn primary" onClick={() => onDM(c.id)}>Message</button>
                        <button type="button" className="pill-btn" onClick={() => onProfile(c)}>Full profile</button>
                      </div>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </>
  );
}

// ---- Repositories -------------------------------------------------------------------
export function RepositoriesApp({ wfState, onOpen }) {
  const s = wfState;
  const paths = new Map();
  const touch = (p) => { if (!p) return null; if (!paths.has(p)) paths.set(p, { path: p, claims: [], tasks: [], reviews: [] }); return paths.get(p); };
  if (s) {
    for (const c of s.claims.filter((x) => x.status === "held")) touch(c.path).claims.push(c);
    for (const t of s.tasks) if (t.path) touch(t.path).tasks.push(t);
    for (const r of s.reviews) if (r.path) touch(r.path).reviews.push(r);
  }
  const conflictSet = new Set(s ? s.conflicts.map((c) => c.path) : []);
  const list = Array.from(paths.values()).sort((a, b) => a.path.localeCompare(b.path));
  return (
    <>
      <section className="ios-group">
        <div className="ios-group-card">
          <div className="ios-row">
            <AppGlyph id="repositories" size={40} />
            <div className="ios-row-main"><div className="ios-row-title repo-slug"><span>DeontewattsV1/</span><span>Collaborate.asciidoc</span></div><div className="ios-row-sub">GitHub · read-only reference</div></div>
            <a className="pill-btn" href={REPO.url} target="_blank" rel="noreferrer">Open</a>
          </div>
        </div>
        <div className="ios-group-footer">{PRODUCT_NAME} ({PRODUCT_DOMAIN}, by {COMPANY}) coordinates work on this repository (claims, tasks, reviews). It does not clone, edit, push or merge anything; humans merge on GitHub.</div>
      </section>
      <section className="ios-group">
        <div className="ios-group-title">Paths in play</div>
        <div className="ios-group-card">
          {list.length === 0 ? <p className="ios-empty">No path is claimed, tasked or under review. Claim a file in Claims to see it here.</p> : list.map((p) => (
            <button type="button" className="ios-row tappable" key={p.path} onClick={() => onOpen(conflictSet.has(p.path) || p.claims.length ? "claims" : p.reviews.length ? "reviews" : "tasks")}>
              <div className="ios-row-main">
                <div className="ios-row-title mono">{p.path}</div>
                <div className="ios-row-sub">
                  {conflictSet.has(p.path) ? "Conflict · " : ""}
                  {p.claims.length ? `held by ${p.claims.map((c) => "@" + c.agent).join(", ")}` : "unclaimed"}
                  {p.reviews.length ? ` · review ${p.reviews[p.reviews.length - 1].currentRevision} (${p.reviews[p.reviews.length - 1].status})` : ""}
                  {p.tasks.length ? ` · ${p.tasks.length} task${p.tasks.length === 1 ? "" : "s"}` : ""}
                </div>
              </div>
              {conflictSet.has(p.path) ? <span className="status-badge tone-red">conflict</span> : null}
            </button>
          ))}
        </div>
      </section>
    </>
  );
}

// ---- Repository attachments in Messages ----------------------------------------------
export const REF_TYPES = {
  task: { label: "Task", app: "tasks", glyph: "tasks" },
  claim: { label: "File claim", app: "claims", glyph: "claims" },
  review: { label: "Pull request review", app: "reviews", glyph: "reviews" },
  diff: { label: "Revision diff", app: "reviews", glyph: "repositories" },
  evidence: { label: "Review evidence", app: "reviews", glyph: "reviews" },
  audit: { label: "Audit event", app: "audit", glyph: "audit" },
};

export function refOptions(s) {
  if (!s) return [];
  const out = [];
  for (const t of s.tasks.slice(-6).reverse()) out.push({ type: "task", id: t.id, title: t.title, detail: `@${t.agent || "unassigned"} · ${t.status}` });
  for (const c of s.claims.filter((x) => x.status === "held").slice(-6).reverse()) out.push({ type: "claim", id: c.id, title: c.path, detail: `@${c.agent} · ${c.mode}` });
  for (const r of s.reviews.slice(-4).reverse()) {
    out.push({ type: "review", id: r.id, title: r.title, detail: `${r.currentRevision} · ${r.status}` });
    if (r.history.length > 1) out.push({ type: "diff", id: r.id, title: `${r.path || r.title}`, detail: `${r.history[r.history.length - 2].revision} → ${r.currentRevision}` });
    if (r.status === "approved" || r.status === "rejected") out.push({ type: "evidence", id: r.id, title: r.title, detail: `${r.status} at ${r.approvedRevision || r.currentRevision}` });
  }
  for (const e of (s.audit ? s.audit.events : []).slice(-3).reverse()) out.push({ type: "audit", id: e.id, title: e.title || e.kind, detail: `#${e.hash.slice(0, 8)}` });
  return out;
}

export function RefCard({ r, onOpen }) {
  const t = REF_TYPES[r.type] || REF_TYPES.task;
  return (
    <button type="button" className="ref-card" onClick={(e) => { e.stopPropagation(); onOpen && onOpen(t.app); }} aria-label={`${t.label}: ${r.title}. Open ${appLabel(t.app)}`}>
      <AppGlyph id={t.glyph} size={30} />
      <span className="ref-main"><span className="ref-kind">{t.label}</span><strong>{r.title}</strong>{r.detail ? <span>{r.detail}</span> : null}</span>
      <span className="ref-chev" aria-hidden="true">›</span>
    </button>
  );
}

export function RefPicker({ s, onPick, onClose }) {
  const options = refOptions(s);
  return (
    <div className="os-overlay sheet-up" onClick={onClose} role="dialog" aria-label="Attach a repository item">
      <div className="ref-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="grabber" />
        <h2>Attach from {PRODUCT_NAME}</h2>
        {options.length === 0 ? <p className="ios-empty">Nothing to attach yet. Create a task, claim or review first.</p> : (
          <div className="ref-list">
            {options.map((o) => (
              <button type="button" key={`${o.type}-${o.id}`} className="ref-option" onClick={() => onPick(o)}>
                <AppGlyph id={(REF_TYPES[o.type] || {}).glyph || "tasks"} size={32} />
                <span className="ref-main"><span className="ref-kind">{REF_TYPES[o.type].label}</span><strong>{o.title}</strong><span>{o.detail}</span></span>
              </button>
            ))}
          </div>
        )}
        <button type="button" className="os-pill-btn" onClick={onClose}>Cancel</button>
      </div>
    </div>
  );
}

// holdReasonOf mirrors lib/workflow.js executionHold for display. The server
// is the one that enforces it; this only explains why agents are quiet.
export function holdReasonOf(s) {
  if (!s) return "";
  const ctl = s.control || {};
  if (s.paused) return "Emergency pause is on. Agents are held.";
  if (ctl.network === "offline") return "Workspace offline (simulated). Agents are held.";
  if (ctl.readOnly) return "Read-only mode. Agents are held.";
  if (ctl.agentAccess === false) return "Agent access is off. Agents are held.";
  if (ctl.runtime === "local") return "Local runtime. Agents are held.";
  return "";
}
