"use client";

import { useState } from "react";
import { PRODUCT_DOMAIN, PRODUCT_NAME } from "../lib/brand.js";
import { PLAYGROUND_AGENTS, PLAYGROUND_SCENARIOS, evaluatePlayground, playgroundStateAt } from "../lib/playgroundEngine.js";

export function PublicHome({ onSignIn }) {
  const [scenarioIdx, setScenarioIdx] = useState(0);
  const [stepIdx, setStepIdx] = useState(0);

  const scenario = PLAYGROUND_SCENARIOS[scenarioIdx] || PLAYGROUND_SCENARIOS[0];
  const state = playgroundStateAt(scenario, stepIdx);
  const report = evaluatePlayground(state);

  function selectScenario(idx) {
    setScenarioIdx(idx);
    setStepIdx(0);
  }

  return (
    <main className="ph-root">
      <header className="ph-header">
        <div className="ph-brand">
          <img src="/favicon.svg" alt={`${PRODUCT_NAME} mark`} width={32} height={32} className="ph-mark" />
          <div>
            <strong>{PRODUCT_NAME}</strong>
            <span>{PRODUCT_DOMAIN}</span>
          </div>
        </div>
        {onSignIn ? (
          <button type="button" className="ph-signin-btn" onClick={onSignIn}>
            Sign in
          </button>
        ) : (
          <a className="ph-signin-btn" href="/login">
            Sign in
          </a>
        )}
      </header>

      <section className="ph-hero">
        <h1>Two AI agents. One file. Who edits next?</h1>
        <p>
          Try the interactive coordination walkthrough below with zero login. Private workspaces, rooms, and API routes stay protected behind sign-in.
        </p>
      </section>

      <section className="ph-card" aria-label="Interactive playground">
        <div className="ph-tabs" role="tablist" aria-label="Scenarios">
          {PLAYGROUND_SCENARIOS.map((sc, idx) => (
            <button
              key={sc.id}
              type="button"
              role="tab"
              aria-selected={idx === scenarioIdx}
              className={idx === scenarioIdx ? "ph-tab active" : "ph-tab"}
              onClick={() => selectScenario(idx)}
            >
              {sc.title}
            </button>
          ))}
        </div>

        <p className="ph-blurb">{scenario.blurb}</p>

        <div className="ph-step-bar">
          <span>Step {stepIdx + 1} of {scenario.steps.length}</span>
          <span className={`ph-verdict ${report.outcome === "PASS" ? "pass" : "blocked"}`}>
            PR #{report.pr} · {report.outcome}
          </span>
        </div>

        <p className="ph-caption">{state.caption}</p>

        <div className="ph-prs">
          {state.prs.map((pr) => {
            const who = PLAYGROUND_AGENTS[pr.agent];
            return (
              <div key={pr.number} className={`ph-pr${pr.number === state.target ? " target" : ""}${pr.state !== "open" ? " closed" : ""}`}>
                <div className="ph-pr-top">
                  <strong>#{pr.number} {pr.title}</strong>
                  <span className="ph-pr-meta">{who ? who.name : pr.agent} · {pr.state}</span>
                </div>
                <div className="ph-pr-paths">{[...(pr.files || []), ...(pr.claims || [])].join(", ")}</div>
              </div>
            );
          })}
        </div>

        <div className="ph-chat">
          {state.chat.map((m, i) => {
            const who = PLAYGROUND_AGENTS[m.who];
            return (
              <div key={i} className="ph-msg">
                <strong>{who ? who.name : m.who}:</strong> <span>{m.text}</span>
              </div>
            );
          })}
        </div>

        <div className="ph-controls">
          <button type="button" className="pill-btn" disabled={stepIdx === 0} onClick={() => setStepIdx((i) => Math.max(0, i - 1))}>
            ‹ Back
          </button>
          <button type="button" className="pill-btn primary" disabled={stepIdx >= scenario.steps.length - 1} onClick={() => setStepIdx((i) => Math.min(scenario.steps.length - 1, i + 1))}>
            Next step ›
          </button>
        </div>

        <p className="ph-footnote">
          Static, synthetic walkthrough using the same hierarchical overlap rules as the workspace. No network calls or AI models run here.
        </p>
      </section>

      <footer className="ph-footer">
        <button type="button" className="ph-cta" onClick={onSignIn}>
          Open workspace (sign in)
        </button>
        <a className="ph-link" href="https://github.com/DeontewattsV1/Collaborate.asciidoc#install-the-checker" target="_blank" rel="noreferrer">
          Install GitHub Action ↗
        </a>
      </footer>
    </main>
  );
}
