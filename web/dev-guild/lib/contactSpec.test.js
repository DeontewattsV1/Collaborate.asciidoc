import assert from "node:assert/strict";
import test from "node:test";
import { contactSpec, mcpRoster } from "./contactSpec.js";
import { directoryCharacters } from "./directory.js";

test("every contact sheet has its own API, schema, and MCP block", () => {
  const gemini = contactSpec({ id: "gemini", name: "Gemini", kind: "agent" });
  const claude = contactSpec({ id: "claude", name: "Claude", kind: "agent" });
  assert.notEqual(gemini.api.baseUrl, claude.api.baseUrl);
  assert.match(gemini.api.example.body.messages[0].content, /Gemini/);
  assert.equal(gemini.schemas.request.type, "object");
  assert.equal(gemini.schemas.response.type, "object");
  assert.ok(gemini.mcp.tools.every((t) => t.inputSchema && t.inputSchema.type === "object"));
  assert.doesNotMatch(JSON.stringify(gemini), /no OpenAPI document/);

  const dir = directoryCharacters({ GOOGLE_GENERATIVE_AI_API_KEY: "k" });
  const groq = dir.find((c) => c.id === "groq");
  const spec = contactSpec(groq);
  assert.match(spec.api.baseUrl, /groq\.com/);
  assert.match(spec.api.auth, /GROQ_API_KEY/);
  assert.equal(spec.schemas.request.properties.model.const.length > 0, true);

  const roster = mcpRoster();
  assert.equal(roster.length, 3);
  assert.ok(roster.every((s) => s.kind === "mcp" && s.tools.length && s.avatar.endsWith(".webp")));
  const signed = contactSpec(roster[0]);
  assert.equal(signed.mcp.server, "Signed Broker MCP");
  assert.ok(signed.mcp.tools.some((t) => t.name === "collaborate_claim"));
});
