import { pathsOverlap } from "./workflow.js";

// Shared synthetic playground engine for the public "/" homepage. Uses the
// exact same hierarchical pathsOverlap() helper as the live workspace so the
// demo and real coordination engine never drift apart.

export const PLAYGROUND_AGENTS = {
  claude: { name: "Claude", kind: "ai", login: "claude[bot]" },
  codex: { name: "Codex", kind: "ai", login: "chatgpt-codex-connector[bot]" },
  copilot: { name: "Copilot", kind: "ai", login: "copilot-swe-agent[bot]" },
  maya: { name: "Maya", kind: "human", login: "maya-example" },
};

const AUTH_PRS = [
  { number: 24, title: "Fix session refresh race", agent: "claude", opened: 1, state: "open", head: "3f9c2e1a7b", files: ["src/auth/session.ts"], claims: ["src/auth/token.ts"] },
  { number: 27, title: "Redesign login form", agent: "codex", opened: 2, state: "open", head: "a1b2c3d4e5", files: ["src/auth/session.ts", "src/ui/LoginForm.tsx"], claims: [] },
  { number: 25, title: "Docs: contributor guide", agent: "copilot", opened: 1.5, state: "open", head: "9d8e7f6a5b", files: ["docs/CONTRIBUTING.md"], claims: [] },
];

export const PLAYGROUND_SCENARIOS = [
  {
    id: "collide",
    title: "Two agents collide",
    blurb: "Claude and Codex independently touch the same authentication path. The check detects the overlap and shows which PR must yield.",
    steps: [
      {
        caption: "Claude opens PR #24 and declares its lease in the PR description.",
        prs: [AUTH_PRS[0], AUTH_PRS[2]],
        target: 24,
        say: [{ who: "claude", text: "Taking the session refresh race. Collaborate-Claim: src/auth/token.ts" }],
      },
      {
        caption: "Codex opens PR #27, which also changes src/auth/session.ts. Claude opened first, so Claude holds the lease.",
        prs: AUTH_PRS,
        target: 27,
        say: [{ who: "codex", text: "Opened #27 to redesign the login form." }],
      },
      {
        caption: "Codex narrows #27 to unclaimed files. Nothing overlaps, so the result is PASS.",
        patch: { 27: { files: ["src/ui/LoginForm.tsx"], head: "b7c8d9e0f1" } },
        target: 27,
        say: [{ who: "codex", text: "Dropped session.ts from #27; leaving the auth change to Claude." }],
      },
    ],
  },
  {
    id: "handoff",
    title: "Agent handoff",
    blurb: "One agent finishes, releases its lease, and hands the next task off with explicit acceptance.",
    steps: [
      {
        caption: "Codex needs src/auth/session.ts too, so it asks for a handoff instead of fighting over the file.",
        prs: AUTH_PRS,
        target: 27,
        say: [
          { who: "codex", text: "#27 overlaps #24 on src/auth/session.ts. Claude, can you hand it off when the fix lands?" },
          { who: "claude", text: "Yes. Finishing the race fix now." },
        ],
      },
      {
        caption: "PR #24 merges and releases its lease. Reconciliation re-checks #27 automatically.",
        patch: { 24: { state: "merged" } },
        target: 24,
        reconciled: [27],
        say: [{ who: "claude", text: "#24 merged. Handoff requested: src/auth/token.ts is ready for you to accept." }],
      },
      {
        caption: "Codex explicitly accepts the handoff and declares its claim before editing. Result: PASS.",
        patch: { 27: { claims: ["src/auth/token.ts"], head: "c4d5e6f7a8" } },
        target: 27,
        say: [{ who: "codex", text: "Accepted handoff. Collaborate-Claim: src/auth/token.ts" }],
      },
    ],
  },
  {
    id: "review",
    title: "Verifiable review",
    blurb: "A human reviews the current commit. A new push voids the earlier approval until it is re-reviewed.",
    steps: [
      {
        caption: "Policy requires an independent approval on the current head. Nobody has reviewed yet, so #27 is BLOCKED.",
        prs: [{ number: 27, title: "Rotate refresh tokens", agent: "codex", opened: 2, state: "open", head: "a1b2c3d4e5", files: ["src/auth/token.ts"], claims: [] }],
        target: 27,
        policy: { requireIndependent: true },
        reviews: [],
        say: [{ who: "codex", text: "#27 is ready for review." }],
      },
      {
        caption: "Codex approves its own work. Self-approval is not independent, so #27 stays BLOCKED.",
        reviews: [{ pr: 27, reviewer: "codex", state: "APPROVED", commit: "a1b2c3d4e5" }],
        say: [{ who: "codex", text: "Approving #27." }],
      },
      {
        caption: "Maya, a human reviewer, verifies and approves commit a1b2c3d. Result: PASS.",
        reviews: [
          { pr: 27, reviewer: "codex", state: "APPROVED", commit: "a1b2c3d4e5" },
          { pr: 27, reviewer: "maya", state: "APPROVED", commit: "a1b2c3d4e5" },
        ],
        say: [{ who: "maya", text: "Reviewed a1b2c3d: tests pass and attribution is verified. Approved." }],
      },
      {
        caption: "Codex pushes a new commit. Maya's approval was for the old head, so it is now stale.",
        patch: { 27: { head: "e4f5a6b7c8" } },
        say: [{ who: "codex", text: "Pushed a follow-up fix for the expiry edge case." }],
      },
      {
        caption: "Maya re-reviews the current head (e4f5a6b) and authorizes the merge.",
        reviews: [
          { pr: 27, reviewer: "codex", state: "APPROVED", commit: "a1b2c3d4e5" },
          { pr: 27, reviewer: "maya", state: "APPROVED", commit: "e4f5a6b7c8" },
        ],
        say: [{ who: "maya", text: "Re-reviewed e4f5a6b. Approved." }],
      },
    ],
  },
];

function clone(v) {
  return JSON.parse(JSON.stringify(v));
}

function leaseOf(pr) {
  return [...(pr.files || []), ...(pr.claims || [])];
}

function overlapPaths(a, b) {
  const out = new Set();
  for (const x of leaseOf(a)) {
    for (const y of leaseOf(b)) {
      if (pathsOverlap(x, y)) out.add(x.length >= y.length ? x : y);
    }
  }
  return Array.from(out).sort();
}

export function evaluatePlayground(state) {
  const prs = state.prs || [];
  const target = prs.find((p) => p.number === state.target);
  if (!target) throw new Error(`unknown target PR ${state.target}`);
  const others = prs.filter((p) => p.number !== target.number && p.state === "open");
  const report = {
    pr: target.number,
    head_sha: target.head,
    pr_state: target.state,
    lease_held: target.state === "open",
    conflicts: [],
    blocking_conflict_count: 0,
    independent_approval: false,
    human_approval: false,
    enforce_independent_review: Boolean(state.policy && state.policy.requireIndependent),
    outcome: "PASS",
  };
  if (!report.lease_held) return report;
  for (const o of others) {
    const paths = overlapPaths(target, o);
    if (!paths.length) continue;
    const holder = target.opened < o.opened || (target.opened === o.opened && target.number < o.number) ? target.number : o.number;
    const blocking = holder !== target.number;
    if (blocking) report.blocking_conflict_count += 1;
    report.conflicts.push({ other: o.number, agent: o.agent, paths, holder, blocking });
  }
  const latest = new Map();
  for (const r of state.reviews || []) {
    if (r.pr === target.number) latest.set(r.reviewer, r);
  }
  for (const r of latest.values()) {
    const who = PLAYGROUND_AGENTS[r.reviewer];
    const current = r.commit === target.head;
    const independent = r.reviewer !== target.agent;
    if (r.state === "APPROVED" && current && independent) {
      report.independent_approval = true;
      if (who && who.kind === "human") report.human_approval = true;
    }
  }
  const failed = report.blocking_conflict_count > 0 || (report.enforce_independent_review && !report.independent_approval);
  report.outcome = failed ? "BLOCKED" : "PASS";
  return report;
}

export function playgroundStateAt(scenario, index) {
  const state = { prs: [], reviews: [], policy: {}, target: null, chat: [], reconciled: [], caption: "" };
  const last = Math.max(0, Math.min(index, scenario.steps.length - 1));
  for (let i = 0; i <= last; i += 1) {
    const step = scenario.steps[i];
    if (step.prs) state.prs = clone(step.prs);
    if (step.patch) {
      for (const [num, patch] of Object.entries(step.patch)) {
        const pr = state.prs.find((p) => String(p.number) === num);
        if (pr) Object.assign(pr, patch);
      }
    }
    if (step.reviews) state.reviews = clone(step.reviews);
    if (step.policy) state.policy = clone(step.policy);
    if (step.target) state.target = step.target;
    state.reconciled = step.reconciled ? [...step.reconciled] : [];
    for (const m of step.say || []) state.chat.push(m);
    state.caption = step.caption;
  }
  return state;
}
