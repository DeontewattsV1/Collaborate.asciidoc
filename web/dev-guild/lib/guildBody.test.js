import assert from "node:assert/strict";
import test from "node:test";
import { GuardError } from "./secrets/guard.js";
import {
  GUILD_MAX_MESSAGE_CHARS,
  GUILD_PROXY_MAX_BODY_BYTES,
  GUILD_STREAM_MAX_BODY_BYTES,
  assertMessageLength,
  guildBodyError,
  readGuildJson,
} from "./guildBody.js";

const req = (body, headers = {}) => new Request("https://guild.example/api/guild/stream", {
  method: "POST",
  headers: { "content-type": "application/json", ...headers },
  body,
});

test("guild JSON reader accepts a normal chat payload", async () => {
  const body = await readGuildJson(req(JSON.stringify({ thread: "guild", text: "hello" })), GUILD_STREAM_MAX_BODY_BYTES);
  assert.deepEqual(body, { thread: "guild", text: "hello" });
});

test("guild JSON reader rejects an oversized declared body", async () => {
  await assert.rejects(
    readGuildJson(req("{}", { "content-length": String(GUILD_PROXY_MAX_BODY_BYTES + 1) }), GUILD_PROXY_MAX_BODY_BYTES),
    (err) => err instanceof GuardError && err.status === 413 && err.message === "request too large",
  );
});

test("guild JSON reader rejects an oversized stream body", async () => {
  const huge = JSON.stringify({ text: "x".repeat(12 * 1024 * 1024) });
  await assert.rejects(
    readGuildJson(req(huge), GUILD_STREAM_MAX_BODY_BYTES),
    (err) => err instanceof GuardError && err.status === 413 && err.message === "request too large",
  );
  assert.deepEqual(guildBodyError(new GuardError(413, "request too large")), { error: "request too large", status: 413 });
});

test("guild JSON reader keeps the bad-json error shape", async () => {
  await assert.rejects(readGuildJson(req("{bad")), (err) => err instanceof GuardError && err.status === 400 && err.message === "bad json");
  assert.deepEqual(guildBodyError(new GuardError(400, "bad json")), { error: "bad json", status: 400 });
});

test("message length cap allows normal chat and rejects oversized text", () => {
  assert.doesNotThrow(() => assertMessageLength("hello guild"));
  assert.doesNotThrow(() => assertMessageLength("x".repeat(GUILD_MAX_MESSAGE_CHARS)));
  assert.throws(() => assertMessageLength("x".repeat(GUILD_MAX_MESSAGE_CHARS + 1)), (err) => (
    err instanceof GuardError && err.status === 413 && err.message === "message too long"
  ));
});
