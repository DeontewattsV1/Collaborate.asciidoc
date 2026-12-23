"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Avatar } from "./components";

const LOCAL_STORAGE_KEY = "devguild_connected_integrations_v1";

function readLocalConnected() {
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalConnected(ids) {
  try {
    window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // ignore storage errors
  }
}

export function IntegrationsApp() {
  const [filter, setFilter] = useState("most-useful"); // most-useful | all | connected
  const [category, setCategory] = useState("All");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [connectedSet, setConnectedSet] = useState(() => new Set());
  const [selected, setSelected] = useState(null);
  const [toggling, setToggling] = useState("");

  // Load initial data from /api/integrations
  const fetchCatalog = useCallback(async ({ q, cat, mode, pageNum }) => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({
        filter: mode,
        category: cat,
        q,
        page: String(pageNum),
        limit: "48",
      });
      const res = await fetch(`/api/integrations?${params.toString()}`);
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Could not load integrations.");
      setData(json);
      const serverIds = Array.isArray(json.connectedIds) ? json.connectedIds : [];
      const localIds = readLocalConnected();
      const merged = new Set([...localIds, ...serverIds]);
      setConnectedSet(merged);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchCatalog({ q: query, cat: category, mode: filter, pageNum: page });
    }, query ? 120 : 0);
    return () => clearTimeout(timer);
  }, [query, category, filter, page, fetchCatalog]);

  function onChangeFilter(next) {
    setFilter(next);
    setCategory("All");
    setPage(1);
  }

  function onChangeCategory(next) {
    setCategory(next);
    setPage(1);
  }

  async function toggleConnect(item) {
    if (!item || toggling) return;
    setToggling(item.id);
    const isCurrentlyConnected = connectedSet.has(item.id);
    const action = isCurrentlyConnected ? "disconnect" : "connect";

    // Optimistic update
    const nextSet = new Set(connectedSet);
    if (action === "connect") nextSet.add(item.id);
    else nextSet.delete(item.id);
    setConnectedSet(nextSet);
    writeLocalConnected(Array.from(nextSet));

    try {
      const res = await fetch("/api/integrations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: item.id, action }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && Array.isArray(json.connectedIds)) {
        const synced = new Set(json.connectedIds);
        setConnectedSet(synced);
        writeLocalConnected(json.connectedIds);
      }
      if (filter === "connected") {
        fetchCatalog({ q: query, cat: category, mode: filter, pageNum: page });
      }
    } catch {
      // Keep local optimistic state if offline/sandboxed
    } finally {
      setToggling("");
    }
  }

  const items = useMemo(() => {
    const raw = (data && data.items) || [];
    if (filter === "connected") {
      return raw.filter((item) => connectedSet.has(item.id));
    }
    return raw;
  }, [data, filter, connectedSet]);

  const categories = (data && data.categories) || [];
  const totalCatalog = (data && data.totalCatalog) || 575;
  const mostUsefulCount = (data && data.mostUsefulCount) || 36;
  const totalFiltered = (data && data.totalFiltered) || 0;
  const totalPages = (data && data.totalPages) || 1;

  return (
    <div className="int-wrap">
      <div className="int-summary">
        <div className="int-stat">
          <strong>{totalCatalog}</strong>
          <span>Integrations</span>
        </div>
        <div className="int-stat gold">
          <strong>{mostUsefulCount}</strong>
          <span>Most Useful</span>
        </div>
        <div className="int-stat green">
          <strong>{connectedSet.size}</strong>
          <span>Saved (unverified)</span>
        </div>
      </div>

      <div className="int-notice" role="note">
        {(data && data.verificationNotice) || "Selections are saved as bookmarks only — live provider OAuth and authorization are not verified yet."}
      </div>

      <div className="ios-search-wrap int-search">
        <div className="ios-search-box">
          <span aria-hidden="true">🔍</span>
          <input
            type="search"
            placeholder={`Search ${totalCatalog} integrations, categories, auth...`}
            aria-label="Search integrations"
            value={query}
            onChange={(e) => { setQuery(e.target.value); setPage(1); }}
          />
          {query ? (
            <button type="button" className="int-clear-btn" onClick={() => { setQuery(""); setPage(1); }} aria-label="Clear search">
              ✕
            </button>
          ) : null}
        </div>
      </div>

      <div className="int-filters" role="tablist" aria-label="Integrations view">
        <button
          type="button"
          role="tab"
          aria-selected={filter === "most-useful"}
          className={filter === "most-useful" ? "int-filter active" : "int-filter"}
          onClick={() => onChangeFilter("most-useful")}
        >
          ★ Most Useful ({mostUsefulCount})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={filter === "all"}
          className={filter === "all" ? "int-filter active" : "int-filter"}
          onClick={() => onChangeFilter("all")}
        >
          All ({totalCatalog})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={filter === "connected"}
          className={filter === "connected" ? "int-filter active" : "int-filter"}
          onClick={() => onChangeFilter("connected")}
        >
          Connected ({connectedSet.size})
        </button>
      </div>

      <div className="section-pills int-cats" role="tablist" aria-label="Integration categories">
        <button
          type="button"
          className={category === "All" ? "section-pill active" : "section-pill"}
          onClick={() => onChangeCategory("All")}
        >
          All ({filter === "most-useful" ? mostUsefulCount : filter === "connected" ? connectedSet.size : totalCatalog})
        </button>
        {categories.filter((c) => c.count > 0).map((cat) => (
          <button
            key={cat.name}
            type="button"
            className={category === cat.name ? "section-pill active" : "section-pill"}
            onClick={() => onChangeCategory(cat.name)}
          >
            {cat.name} ({cat.count})
          </button>
        ))}
      </div>

      {error ? <div className="err-banner">{error}</div> : null}

      <div className="int-list-meta">
        <span>
          {filter === "most-useful" ? "Featured Most Useful tier" : filter === "connected" ? "Connected integrations" : "Full catalog"}
          {category !== "All" ? ` · ${category}` : ""}
        </span>
        <span>{loading ? "Loading…" : `${totalFiltered} shown`}</span>
      </div>

      {!loading && items.length === 0 ? (
        <div className="ios-empty int-empty">
          {filter === "connected"
            ? "No integrations connected yet. Tap any integration to connect it."
            : "No integrations matched that filter."}
        </div>
      ) : (
        <div className="int-grid">
          {items.map((item) => {
            const isConn = connectedSet.has(item.id);
            return (
              <button
                key={item.id}
                type="button"
                className={`int-card${isConn ? " connected" : ""}`}
                onClick={() => setSelected(item)}
              >
                <div className="int-card-top">
                  <Avatar avatar={item.avatar} color={item.color} name={item.name} size="sm" />
                  <div className="int-card-title">
                    <div className="int-card-name">
                      <strong>{item.name}</strong>
                      {item.tier === "most-useful" ? (
                        <span className="int-badge gold" title="Most Useful">★ #{item.usefulnessRank}</span>
                      ) : null}
                      {isConn ? <span className="int-badge ok">Saved (unverified)</span> : null}
                    </div>
                    <div className="int-card-sub">
                      <span>{item.category}</span>
                      <span>·</span>
                      <span>{item.authType}</span>
                    </div>
                  </div>
                </div>
                <p className="int-card-desc">{item.description}</p>
              </button>
            );
          })}
        </div>
      )}

      {totalPages > 1 ? (
        <div className="int-pager">
          <button
            type="button"
            className="pill-btn"
            disabled={page <= 1 || loading}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            ‹ Prev
          </button>
          <span className="int-page-label">Page {page} of {totalPages}</span>
          <button
            type="button"
            className="pill-btn primary"
            disabled={page >= totalPages || loading}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
          >
            Next ›
          </button>
        </div>
      ) : null}

      {selected ? (
        <div className="sheet-backdrop" onClick={() => setSelected(null)} role="dialog" aria-modal="true" aria-label={selected.name}>
          <div className="sheet int-detail-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-head">
              <button type="button" className="ios-text-btn" onClick={() => setSelected(null)}>Done</button>
              <strong>{selected.name}</strong>
              <span className="mp-head-spacer" />
            </div>
            <div className="sheet-body int-detail-body">
              <div className="int-detail-hero">
                <Avatar avatar={selected.avatar} color={selected.color} name={selected.name} size="lg" />
                <div>
                  <h3>{selected.name}</h3>
                  <div className="int-detail-badges">
                    <span className="int-badge muted">{selected.category}</span>
                    <span className="int-badge muted">{selected.authType}</span>
                    {selected.tier === "most-useful" ? (
                      <span className="int-badge gold">★ Most Useful #{selected.usefulnessRank}</span>
                    ) : null}
                  </div>
                </div>
              </div>
              <p className="int-detail-desc">{selected.description}</p>
              <div className="int-detail-section">
                <span className="int-detail-kicker">Key Capabilities</span>
                <div className="int-cap-chips">
                  {(selected.capabilities || []).map((cap) => (
                    <span key={cap} className="int-cap-chip">{cap}</span>
                  ))}
                </div>
              </div>
              <div className="int-detail-actions">
                <button
                  type="button"
                  className={connectedSet.has(selected.id) ? "mp-btn-secondary" : "mp-btn-primary"}
                  disabled={toggling === selected.id}
                  onClick={() => toggleConnect(selected)}
                >
                  {toggling === selected.id
                    ? "Saving…"
                    : connectedSet.has(selected.id)
                      ? "Remove Selection"
                      : "Save Selection (Unverified)"}
                </button>
                {selected.docsUrl ? (
                  <a className="mp-btn-link" href={selected.docsUrl} target="_blank" rel="noreferrer">
                    View Docs ↗
                  </a>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
