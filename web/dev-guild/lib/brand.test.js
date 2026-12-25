import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  APP_TITLE_DEFAULT,
  APP_TITLE_TEMPLATE,
  CANONICAL_URL,
  COMMUNITY_NAME,
  COMPANY,
  DEMO_GROUP_TITLE,
  DESCRIPTION,
  INFRA_ALIAS_HOST,
  LEGAL_LINE,
  METADATA_BASE_URL,
  OTP_EXPIRY_MINUTES,
  PRODUCT_DOMAIN,
  PRODUCT_NAME,
  REPO_SLUG,
  SHORT_DESCRIPTION,
  SHORT_LABEL,
  SUPPORT_EMAIL,
  TAGLINE,
  formatVerificationEmail,
  formatVerificationSms,
} from "./brand.js";
import manifest from "../app/manifest.js";
import {
  requestOtpChallenge,
  resetOtpStateForTest,
  verifyOtpChallenge,
} from "./accountAuth.js";
import { getGroupName } from "./auth.js";
import { buildCatalog, listThreads, resetStoreForTest } from "./store.js";

const LIB_DIR = path.dirname(fileURLToPath(import.meta.url));
const APP_ROOT = path.resolve(LIB_DIR, "..");
const REPO_ROOT = path.resolve(APP_ROOT, "../..");

function readRepoFile(relPath) {
  return fs.readFileSync(path.join(REPO_ROOT, relPath), "utf8");
}

test("brand.js exports canonical Ping-Pong constants and formatters", () => {
  assert.equal(PRODUCT_NAME, "Ping-Pong");
  assert.equal(SHORT_LABEL, "Ping-Pong");
  assert.equal(PRODUCT_DOMAIN, "ping-pong.pro");
  assert.equal(COMPANY, "GoodShyt Group Inc.");
  assert.equal(CANONICAL_URL, "https://ping-pong.pro/");
  assert.equal(METADATA_BASE_URL, "https://ping-pong.pro");
  assert.equal(COMMUNITY_NAME, "Dev Guild");
  assert.equal(INFRA_ALIAS_HOST, "collaborate-asciidoc.fly.dev");
  assert.equal(REPO_SLUG, "DeontewattsV1/Collaborate.asciidoc");
  assert.ok(TAGLINE.length > 0);
  assert.match(DESCRIPTION, /claim files, hand off work, and review changes/i);
  assert.ok(SHORT_DESCRIPTION.length > 0);
  assert.equal(SUPPORT_EMAIL, "support@ping-pong.pro");
  assert.ok(LEGAL_LINE.includes("GoodShyt Group Inc."));
  assert.ok(LEGAL_LINE.includes("ping-pong.pro"));
  assert.ok(APP_TITLE_DEFAULT.includes("Ping-Pong"));
  assert.ok(APP_TITLE_TEMPLATE.includes("Ping-Pong"));
  assert.equal(DEMO_GROUP_TITLE, "Ping-Pong Demo");
  assert.equal(OTP_EXPIRY_MINUTES, 10);

  const email = formatVerificationEmail("482913");
  assert.equal(email.subject, "Your Ping-Pong sign-in code");
  assert.match(email.text, /482913/);
  assert.match(email.text, /Ping-Pong/);
  assert.match(email.text, /10 minutes/);
  assert.match(email.text, /GoodShyt Group Inc\./);
  assert.match(email.text, /https:\/\/ping-pong\.pro\//);
  assert.doesNotMatch(email.subject + email.text, /Dev Guild/i);

  const sms = formatVerificationSms("482913");
  assert.match(sms, /Ping-Pong/);
  assert.match(sms, /482913/);
  assert.match(sms, /10 min/);
  assert.match(sms, /ping-pong\.pro/);
  assert.doesNotMatch(sms, /Dev Guild/i);
  assert.ok(sms.length <= 160, `SMS exceeded 160 chars: ${sms.length}`);
  assert.match(sms, /^[\x20-\x7E]+$/, "SMS must use GSM-7/ASCII characters only");
});

test("app/layout.js configures Ping-Pong metadata, canonical URL, and GoodShyt Group Inc.", () => {
  const layoutSrc = readRepoFile("web/dev-guild/app/layout.js");
  assert.match(layoutSrc, /lib\/brand\.js|brand/);
  assert.match(layoutSrc, /APP_TITLE_DEFAULT|Ping-Pong/);
  assert.match(layoutSrc, /METADATA_BASE_URL|https:\/\/ping-pong\.pro/);
  assert.match(layoutSrc, /CANONICAL_URL|https:\/\/ping-pong\.pro\//);
  assert.match(layoutSrc, /COMPANY|GoodShyt Group Inc\./);
  assert.match(layoutSrc, /alternates:\s*\{/);
  assert.doesNotMatch(layoutSrc, /"Dev Guild"/);
  assert.doesNotMatch(layoutSrc, /"Collaborate\.asciidoc"/);
  assert.doesNotMatch(layoutSrc, /collaborate-asciidoc\.fly\.dev/);
});

test("app/manifest.js rebrands display metadata while preserving ID, scope, start_url, and icon paths", () => {
  const m = manifest();
  assert.equal(m.id, "/");
  assert.equal(m.start_url, "/");
  assert.equal(m.scope, "/");
  assert.equal(m.display, "standalone");
  assert.equal(m.name, "Ping-Pong");
  assert.equal(m.short_name, "Ping-Pong");
  assert.doesNotMatch(m.description, /guild/i);
  const iconSrcs = (m.icons || []).map((i) => i.src);
  assert.ok(iconSrcs.includes("/icons/icon-192.png"));
  assert.ok(iconSrcs.includes("/icons/icon-512.png"));
  assert.ok(iconSrcs.includes("/icons/maskable-512.png"));
});

test("app/opengraph-image.alt.txt reflects Ping-Pong identity", () => {
  const alt = readRepoFile("web/dev-guild/app/opengraph-image.alt.txt").trim();
  assert.match(alt, /Ping-Pong/);
  assert.match(alt, /GoodShyt Group Inc\./);
  assert.doesNotMatch(alt, /Collaborate\.asciidoc/);
});

test("OTP email and SMS verification messages use Ping-Pong branding while preserving code delivery and verification", async () => {
  resetOtpStateForTest();
  const captured = [];
  const mockFetch = async (url, init = {}) => {
    captured.push({ url: String(url), init });
    return new Response(JSON.stringify({ id: "mock_id" }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };

  const emailEnv = {
    RESEND_API_KEY: "re_test_key",
    AUTH_EMAIL_FROM: "Ping-Pong <auth@ping-pong.pro>",
    GUILD_ACCOUNT_SECRET: "unit-test-account-secret",
    GUILD_SESSION_FILE: path.join(fs.mkdtempSync(path.join(os.tmpdir(), "guild-brand-")), "s.json"),
  };
  const emailReq = await requestOtpChallenge({
    channel: "email",
    destination: "player@example.com",
    clientKey: "brand-email-test",
    env: emailEnv,
    now: 1_700_000_000_000,
    fetchImpl: mockFetch,
  });
  assert.equal(emailReq.channel, "email");
  assert.equal(captured.length, 1);
  const emailBody = JSON.parse(captured[0].init.body);
  const codeMatch = emailBody.text.match(/\b(\d{6})\b/);
  assert.ok(codeMatch, "email body must interpolate a 6-digit code");
  assert.equal(emailBody.subject, "Your Ping-Pong sign-in code");
  assert.match(emailBody.text, /Ping-Pong/);
  assert.match(emailBody.text, /10 minutes/);
  assert.match(emailBody.text, /https:\/\/ping-pong\.pro\//);
  assert.match(emailBody.text, /GoodShyt Group Inc\./);
  assert.doesNotMatch(emailBody.subject + emailBody.text, /Dev Guild/i);

  const verifiedEmail = await verifyOtpChallenge({
    channel: "email",
    destination: "player@example.com",
    code: codeMatch[1],
    challengeCookie: emailReq.challengeCookie,
    env: emailEnv,
    now: 1_700_000_010_000,
    fetchImpl: mockFetch,
  });
  assert.equal(verifiedEmail.ok, true);
  assert.equal(verifiedEmail.account.provider, "email");

  const smsEnv = {
    TWILIO_ACCOUNT_SID: "AC_TEST_SID",
    TWILIO_AUTH_TOKEN: "twilio_test_token",
    TWILIO_FROM_NUMBER: "+15555550100",
    GUILD_ACCOUNT_SECRET: "unit-test-account-secret",
    GUILD_SESSION_FILE: emailEnv.GUILD_SESSION_FILE,
  };
  const smsReq = await requestOtpChallenge({
    channel: "phone",
    destination: "+15555550199",
    clientKey: "brand-sms-test",
    env: smsEnv,
    now: 1_700_000_000_000,
    fetchImpl: mockFetch,
  });
  assert.equal(smsReq.ok, true);
  assert.equal(smsReq.channel, "phone");
  assert.equal(captured.length, 2);
  const smsParams = new URLSearchParams(captured[1].init.body);
  const smsText = smsParams.get("Body") || "";
  const smsCodeMatch = smsText.match(/\b(\d{6})\b/);
  assert.ok(smsCodeMatch, "SMS body must interpolate a 6-digit code");
  assert.match(smsText, /Ping-Pong/);
  assert.match(smsText, /10 min/);
  assert.match(smsText, /ping-pong\.pro/);
  assert.doesNotMatch(smsText, /Dev Guild/i);
  assert.ok(smsText.length <= 160, `SMS exceeded 160 chars: ${smsText.length}`);
  assert.match(smsText, /^[\x20-\x7E]+$/, "SMS should be GSM-7 ASCII");

  const verifiedSms = await verifyOtpChallenge({
    channel: "phone",
    destination: "+15555550199",
    code: smsCodeMatch[1],
    challengeCookie: smsReq.challengeCookie,
    env: smsEnv,
    now: 1_700_000_010_000,
    fetchImpl: mockFetch,
  });
  assert.equal(verifiedSms.ok, true);
  assert.equal(verifiedSms.account.provider, "phone");
  resetOtpStateForTest();
});

test("room defaults use Ping-Pong while preserving configured or saved room names even if legacy", async () => {
  resetStoreForTest();
  assert.equal(getGroupName({}), "Ping-Pong");
  assert.equal(getGroupName({ GUILD_GROUP_NAME: "Dev Guild" }), "Dev Guild");

  const catalog = await buildCatalog({ env: {} });
  const defaultThread = (await listThreads({ catalog, env: {} })).find((t) => t.id === "guild");
  assert.equal(defaultThread?.title, "Ping-Pong");

  const envNamedThread = (
    await listThreads({ catalog, env: { GUILD_GROUP_NAME: "Dev Guild" } })
  ).find((t) => t.id === "guild");
  assert.equal(envNamedThread?.title, "Dev Guild");

  const savedNamedThread = (
    await listThreads({ catalog, cookiePrefs: { title: "Dev Guild" }, env: {} })
  ).find((t) => t.id === "guild");
  assert.equal(savedNamedThread?.title, "Dev Guild");

  const demoThread = (
    await listThreads({ catalog, env: { GUILD_DEMO: "1" } })
  ).find((t) => t.id === "guild");
  assert.equal(demoThread?.title, "Ping-Pong Demo");
});

test("no unexpected legacy product copy remains in rebranded customer-facing files", () => {
  const checkedFiles = [
    "web/dev-guild/app/layout.js",
    "web/dev-guild/app/manifest.js",
    "web/dev-guild/app/opengraph-image.alt.txt",
    "web/dev-guild/app/authModal.js",
    "web/dev-guild/app/api/session/route.js",
    "web/dev-guild/app/apps.js",
    "web/dev-guild/lib/accountAuth.js",
    "README.md",
    "site/index.html",
    "site/playground.html",
  ];

  // Explicit allowlist for preserved technical identifiers, repo slugs, infra aliases,
  // and intentional Dev Guild community/lore descriptions.
  const allowlist = [
    /DeontewattsV1\/Collaborate\.asciidoc/i,
    /deontewattsv1\.github\.io\/Collaborate\.asciidoc/i,
    /Collaborate-Claim\b/,
    /Collaborate Check/i,
    /CollaboratePlayground/,
    /COLLAB_AGENT/,
    /\.?\/?collaborate\b/,
    /collaborate_/,
    /collaborate\.sqlite/,
    /collaborate-asciidoc\.vercel\.app/,
    /infrastructure alias/i,
    /legacy Fly/i,
    /fly\.dev\/terminal/i,
    /flyHost|INFRA_ALIAS_HOST/,
    /API & log server/,
    /\/api\/log/,
    /web\/dev-guild/i,
    /DEV-GUILD|DEV_GUILD|GUILD_/,
    /dev-guild-/i,
    /Dev Guild.*(community|character|lore|roster|fox|lineup|members|room|rooms|hosts|houses|group|directory)/i,
    /(community|character|lore|roster|fox|lineup|underneath).*Dev Guild/i,
  ];

  // Files where "Dev Guild" itself is disallowed outside explicit community-layer wording.
  const strictNoDevGuildProductCopy = new Set([
    "web/dev-guild/app/layout.js",
    "web/dev-guild/app/manifest.js",
    "web/dev-guild/app/opengraph-image.alt.txt",
    "web/dev-guild/app/authModal.js",
    "web/dev-guild/app/api/session/route.js",
    "web/dev-guild/app/apps.js",
    "web/dev-guild/lib/accountAuth.js",
    "site/playground.html",
  ]);

  const legacyProductPatterns = [
    /\bDev Guild\b/,
    /\bCollaborate\.asciidoc\b/,
    /\bCollaborate\b/,
    /collaborate-asciidoc\.fly\.dev/,
  ];

  const violations = [];
  for (const relPath of checkedFiles) {
    const lines = readRepoFile(relPath).split(/\r?\n/);
    lines.forEach((line, idx) => {
      if (strictNoDevGuildProductCopy.has(relPath) && /\bDev Guild\b/.test(line)) {
        if (!/COMMUNITY_NAME|character community|Dev Guild community|Dev Guild lore|Dev Guild rooms/i.test(line)) {
          violations.push(`${relPath}:${idx + 1}: unexpected "Dev Guild" in product chrome -> ${line.trim()}`);
        }
      }
      for (const pattern of legacyProductPatterns) {
        if (!pattern.test(line)) continue;
        const allowed = allowlist.some((re) => re.test(line));
        if (!allowed) {
          violations.push(`${relPath}:${idx + 1}: legacy copy matched ${pattern} -> ${line.trim()}`);
        }
      }
    });
  }

  assert.deepEqual(violations, []);
});
