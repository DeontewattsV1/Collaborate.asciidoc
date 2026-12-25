import assert from "node:assert/strict";
import test from "node:test";
import {
  INTEGRATION_CATEGORIES,
  getIntegrationById,
  getIntegrationsCatalog,
  isValidCategory,
  parseConnectedCookie,
  queryIntegrations,
  serializeConnectedCookie,
} from "./integrations.js";

test("integrations catalog has >= 526 unique real integrations with valid categories and no placeholders", () => {
  const catalog = getIntegrationsCatalog();
  assert.ok(catalog.length >= 526, `expected >= 526 integrations, found ${catalog.length}`);

  const ids = new Set();
  const names = new Set();
  for (const item of catalog) {
    assert.ok(item.id && /^[a-z0-9-]+$/.test(item.id), `invalid id: ${item.id}`);
    assert.equal(ids.has(item.id), false, `duplicate id: ${item.id}`);
    ids.add(item.id);

    const normName = item.name.toLowerCase().trim();
    assert.ok(normName.length >= 2, `invalid name for ${item.id}`);
    assert.equal(names.has(normName), false, `duplicate name: ${item.name}`);
    names.add(normName);

    assert.equal(/^(placeholder|sample|dummy|test integration|tool \d+)/i.test(item.name), false, `placeholder name: ${item.name}`);
    assert.equal(isValidCategory(item.category), true, `invalid category ${item.category} on ${item.id}`);
    assert.ok(item.description && item.description.length >= 15, `missing description on ${item.id}`);
    assert.ok(item.authType, `missing authType on ${item.id}`);
    assert.ok(Array.isArray(item.capabilities) && item.capabilities.length >= 2, `missing capabilities on ${item.id}`);
  }
});

test("Most Useful tier is present, ordered first, and includes everyday essentials", () => {
  const catalog = getIntegrationsCatalog();
  const mostUseful = catalog.filter((i) => i.tier === "most-useful");
  assert.ok(mostUseful.length >= 20, `expected >= 20 Most Useful integrations, found ${mostUseful.length}`);

  // Every Most Useful item appears at the start of the catalog in ascending usefulnessRank order
  for (let i = 0; i < mostUseful.length; i++) {
    assert.equal(catalog[i].tier, "most-useful");
    assert.equal(catalog[i].usefulnessRank, i + 1);
  }

  for (const essential of ["github", "vercel", "slack", "linear", "notion", "stripe", "openai", "anthropic", "figma", "supabase", "neon", "postgresql", "aws", "cloudflare", "discord", "twilio", "resend", "zapier", "sentry", "posthog"]) {
    const found = getIntegrationById(essential);
    assert.ok(found, `missing essential integration: ${essential}`);
    assert.equal(found.tier, "most-useful", `${essential} should be in Most Useful tier`);
  }
});

test("queryIntegrations filters by Most Useful, All, Connected, category, search, and paginates", () => {
  const defaultRes = queryIntegrations({ filter: "most-useful", limit: 12, page: 1 });
  assert.equal(defaultRes.items.length, 12);
  assert.equal(defaultRes.items[0].id, "github");
  assert.ok(defaultRes.totalCatalog >= 526);
  assert.equal(defaultRes.categories.length, INTEGRATION_CATEGORIES.length);

  const searchRes = queryIntegrations({ filter: "all", q: "stripe" });
  assert.ok(searchRes.items.some((i) => i.id === "stripe"));

  const catRes = queryIntegrations({ filter: "all", category: "AI & LLMs", limit: 50 });
  assert.ok(catRes.items.length > 0);
  assert.equal(catRes.items.every((i) => i.category === "AI & LLMs"), true);

  const connectedRes = queryIntegrations({ filter: "connected", connectedIds: ["github", "vercel"] });
  assert.equal(connectedRes.totalFiltered, 2);
  assert.equal(connectedRes.verifiedCount, 0);
  assert.equal(connectedRes.savedCount, 2);
  assert.ok(connectedRes.verificationNotice);
  assert.equal(connectedRes.items.every((i) => i.connected === true && i.verified === false && i.connectionState === "saved_unverified"), true);
});

test("connected integrations cookie serialization ignores unknown IDs and deduplicates", () => {
  const raw = serializeConnectedCookie(["github", "vercel", "github", "nonexistent-id-xyz"]);
  assert.deepEqual(parseConnectedCookie(raw), ["github", "vercel"]);
  assert.deepEqual(parseConnectedCookie("not-valid-base64!!!"), []);
});
