import assert from "node:assert/strict";
import test from "node:test";
import { applySandbox, emptySandbox, sandboxHold, sandboxView } from "./sandboxWorkflow.js";

test("demo sandbox toggles controls without a server and labels the hold", () => {
  let state = emptySandbox();
  state = applySandbox(state, { op: "control", network: "offline" }, "2026-12-21T00:00:00.000Z");
  assert.equal(state.control.network, "offline");
  assert.match(sandboxHold(state), /offline/);
  assert.throws(() => applySandbox(state, { op: "claim", path: "web/dev-guild/app/ui.js", agent: "claude" }), /sandbox/);
  state = applySandbox(state, { op: "control", network: "online", runtime: "cloud", readOnly: false, agentAccess: true }, "2026-12-21T00:00:01.000Z");
  state = applySandbox(state, { op: "pause", on: true }, "2026-12-21T00:00:02.000Z");
  assert.equal(sandboxView(state).paused, true);
  assert.equal(sandboxView(state).sandbox, true);
  assert.match(sandboxView(state).island.body, /sandbox/i);
  state = applySandbox(state, { op: "pause", on: false }, "2026-12-21T00:00:03.000Z");
  state = applySandbox(state, { op: "claim", path: "web/dev-guild/app/ui.js", agent: "claude", mode: "write" }, "2026-12-21T00:00:04.000Z");
  state = applySandbox(state, { op: "file", name: "notes.txt", size: 12, type: "text/plain" }, "2026-12-21T00:00:05.000Z");
  const view = sandboxView(state);
  assert.equal(view.claims[0].status, "held");
  assert.equal(view.files[0].name, "notes.txt");
  assert.equal(view.files[0].sandbox, true);
  assert.ok(view.audit.events.some((e) => e.kind === "card:claim"));
});
