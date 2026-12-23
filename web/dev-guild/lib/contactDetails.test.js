import assert from "node:assert/strict";
import test from "node:test";
import { BUILTIN_AGENTS, BUILTIN_TOOLS, FREE_PRESETS } from "./cast.js";
import { contactDetailsFor } from "./contactDetails.js";
import { directoryCharacters } from "./directory.js";
import { portraitSpec, portraitSvg } from "./avatarPortrait.js";
import { applyDemoOp, foldDemoWorkflow, snapshotDemoWorkflow } from "./demoWorkflow.js";

test("every built-in agent, tool, preset and directory contact has API, schema and MCP details", () => {
  const all = [...BUILTIN_AGENTS, ...BUILTIN_TOOLS, ...FREE_PRESETS, ...directoryCharacters({})];
  assert.ok(all.length >= 500);
  const avatars = new Set();
  for (const contact of all) {
    const details = contact.details || contactDetailsFor(contact);
    assert.ok(details.api && details.api.baseUrl, `${contact.id} missing API base`);
    assert.ok(details.api.auth, `${contact.id} missing API auth`);
    assert.ok(details.api.example, `${contact.id} missing API example`);
    assert.ok(details.schemas && details.schemas.request, `${contact.id} missing request schema`);
    assert.ok(details.mcp && details.mcp.server, `${contact.id} missing MCP server`);
    assert.ok(Array.isArray(details.mcp.tools) && details.mcp.tools.length, `${contact.id} missing MCP tools`);
    assert.ok(contact.avatar, `${contact.id} missing avatar`);
    assert.equal(avatars.has(contact.avatar), false, `${contact.id} reuses avatar ${contact.avatar}`);
    avatars.add(contact.avatar);
  }
});

test("generated portraits are unique per contact id", () => {
  const a = portraitSvg({ id: "groq", name: "Groq", color: "#F97316", animal: "bunny" });
  const b = portraitSvg({ id: "openai-api", name: "OpenAI", color: "#F97316", animal: "bunny" });
  assert.notEqual(a, b);
  assert.notEqual(portraitSpec({ id: "claude" }).hue, portraitSpec({ id: "gemini" }).hue);
  assert.match(a, /<svg /);
});

test("demo workflow sandbox toggles control center state without a server", () => {
  let messages = [];
  messages = applyDemoOp(messages, { op: "control", network: "offline", runtime: "local", readOnly: true, agentAccess: false });
  messages = applyDemoOp(messages, { op: "pause", on: true });
  const state = foldDemoWorkflow(messages);
  assert.equal(state.control.network, "offline");
  assert.equal(state.control.runtime, "local");
  assert.equal(state.control.readOnly, true);
  assert.equal(state.paused, true);
  const snap = snapshotDemoWorkflow(messages);
  assert.equal(snap.sandbox, true);
  assert.equal(snap.island.title, "Paused");
});
