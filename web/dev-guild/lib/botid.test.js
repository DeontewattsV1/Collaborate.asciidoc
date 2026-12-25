import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { BOT_DENIED_ERROR, botIdEnforced, rejectBot } from "./botid.js";
import { BOTID_PROTECTED_ROUTES } from "./botidRoutes.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const appDir = path.join(here, "..", "app");
const onVercel = { VERCEL: "1" };
const req = (headers = {}) => new Request("https://guild.example/api/login", { method: "POST", headers });

test("BotID guard returns 403 when the request is classified as a bot", async () => {
  let calls = 0;
  const res = await rejectBot(req(), { env: onVercel, check: async () => { calls += 1; return { isBot: true, isHuman: false }; } });
  assert.equal(calls, 1);
  assert.equal(res.status, 403);
  assert.deepEqual(await res.json(), { error: "Bot detected. Access denied." });
  assert.equal(BOT_DENIED_ERROR, "Bot detected. Access denied.");
});

test("BotID guard lets a verified human through", async () => {
  const res = await rejectBot(req(), { env: onVercel, check: async () => ({ isBot: false, isHuman: true }) });
  assert.equal(res, null);
});

test("BotID guard does not run off Vercel (Fly standalone, local dev, tests)", async () => {
  for (const env of [{}, { VERCEL: "" }, { NODE_ENV: "production" }]) {
    assert.equal(botIdEnforced(env), false);
    const res = await rejectBot(req(), { env, check: async () => { throw new Error("checkBotId must not be called"); } });
    assert.equal(res, null);
  }
  assert.equal(botIdEnforced(onVercel), true);
});

test("bearer-token scripts skip the browser challenge only where allowed", async () => {
  const bot = async () => ({ isBot: true });
  const bearer = req({ authorization: "Bearer owner-token" });
  assert.equal(await rejectBot(bearer, { env: onVercel, allowBearer: true, check: bot }), null);
  const blocked = await rejectBot(bearer, { env: onVercel, check: bot });
  assert.equal(blocked.status, 403);
  const cookieOnly = await rejectBot(req({ authorization: "Basic abc" }), { env: onVercel, allowBearer: true, check: bot });
  assert.equal(cookieOnly.status, 403);
});

test("real botid/server reports humans outside production (local dev and node --test)", async () => {
  const { checkBotId } = await import("botid/server");
  assert.notEqual(process.env.NODE_ENV, "production");
  const verification = await checkBotId();
  assert.equal(verification.isBot, false);
});

function routeFiles(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) out.push(...routeFiles(full));
    else if (name === "route.js") out.push(full);
  }
  return out;
}

function clientMatches(routePath, pattern) {
  const re = new RegExp("^" + pattern.split("*").map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join(".*") + "$");
  return re.test(routePath);
}

test("every route that calls the BotID guard is in the client protect list", () => {
  const guarded = routeFiles(path.join(appDir, "api")).filter((f) => readFileSync(f, "utf8").includes("rejectBot("));
  assert.ok(guarded.length >= 8, `expected guarded routes, found ${guarded.length}`);
  for (const file of guarded) {
    const rel = path.relative(path.join(appDir), path.dirname(file)).split(path.sep);
    const routePath = "/" + rel.map((seg) => (seg.startsWith("[") ? "sample" : seg)).join("/");
    const covered = BOTID_PROTECTED_ROUTES.some((r) => r.method === "POST" && clientMatches(routePath, r.path));
    assert.ok(covered, `${routePath} calls rejectBot but is not covered by BOTID_PROTECTED_ROUTES`);
    // The Guild catch-all only handles specific v1 POSTs. A generic
    // placeholder expands to /api/guild/sample, which is not a UI endpoint.
    const paths = rel.join("/") === "api/guild/[...path]"
      ? [
          "/api/guild/v1/threads",
          "/api/guild/v1/group",
          "/api/guild/v1/group/members",
          "/api/guild/v1/threads/example/messages",
          "/api/guild/v1/threads/example/messages/m_example/reactions",
        ]
      : ["/" + rel.map((seg) => (seg.startsWith("[") ? "sample" : seg)).join("/")];
    for (const routePath of paths) {
      const covered = BOTID_PROTECTED_ROUTES.some((r) => r.method === "POST" && clientMatches(routePath, r.path));
      assert.ok(covered, `${routePath} calls rejectBot but is not covered by BOTID_PROTECTED_ROUTES`);
    }
  }
});

test("health and read-only routes are not protected", () => {
  for (const p of ["/api/health", "/api/session", "/api/guild/directory"]) {
    assert.equal(BOTID_PROTECTED_ROUTES.some((r) => clientMatches(p, r.path) && r.method === "GET"), false);
  }
  assert.equal(readFileSync(path.join(appDir, "api", "health", "route.js"), "utf8").includes("rejectBot"), false);
  const client = readFileSync(path.join(here, "..", "instrumentation-client.js"), "utf8");
  assert.match(client, /initBotId\(\{ protect: BOTID_PROTECTED_ROUTES \}\)/);
});
