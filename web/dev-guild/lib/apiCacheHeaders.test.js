import assert from "node:assert/strict";
import test from "node:test";
import nextConfig from "../next.config.mjs";

test("API routes send Cache-Control: no-store", async () => {
  const rules = await nextConfig.headers();
  const api = rules.find((rule) => rule.source === "/api/:path*");
  assert.ok(api, "missing /api/:path* header rule");
  const cache = api.headers.find((header) => header.key === "Cache-Control");
  assert.equal(cache && cache.value, "no-store");
});
