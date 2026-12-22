import {
  createCipheriv,
  createDecipheriv,
  createHmac,
  createSign,
  randomBytes,
  randomInt,
  scryptSync,
  timingSafeEqual,
} from "crypto";
import { getOwnerToken, revokeSession, sessionEpoch } from "./auth.js";
import { isDemoMode } from "./demo.js";

export const ACCOUNT_COOKIE_NAME = "guild_account";
export const OAUTH_STATE_COOKIE_NAME = "guild_oauth_state";
export const ACCOUNT_SESSION_SECONDS = 14 * 24 * 3600;
export const OAUTH_STATE_SECONDS = 10 * 60;
export const OTP_TTL_MS = 10 * 60 * 1000;
export const OTP_RESEND_COOLDOWN_MS = 30 * 1000;
export const OTP_RATE_WINDOW_MS = 15 * 60 * 1000;
export const OTP_MAX_REQUESTS_PER_WINDOW = 5;
export const OTP_MAX_VERIFY_ATTEMPTS = 5;

const ACCOUNT_PURPOSE = "dev-guild-account-session-v1";
const OAUTH_STATE_PURPOSE = "dev-guild-oauth-state-v1";

const keyCache = new Map();
const otpChallenges = globalThis.__guildOtpChallenges || (globalThis.__guildOtpChallenges = new Map());
const otpRateLimits = globalThis.__guildOtpRateLimits || (globalThis.__guildOtpRateLimits = new Map());
const revokedAccountSids = globalThis.__guildRevokedAccountSids || (globalThis.__guildRevokedAccountSids = new Map());

function processDemoFallbackSecret() {
  if (!globalThis.__guildDemoAccountSecret) {
    // Stable within the process for GUILD_DEMO=1 interactive sign-in without requiring secrets.
    globalThis.__guildDemoAccountSecret = "dev-guild-demo-account-secret-v1";
  }
  return globalThis.__guildDemoAccountSecret;
}

export function getAccountSigningSecret(env) {
  const source = env || process.env;
  const explicit = String(source.GUILD_ACCOUNT_SECRET || "").trim();
  if (explicit) return explicit;
  const owner = getOwnerToken(source);
  if (owner) return owner;
  if (isDemoMode(source)) return processDemoFallbackSecret();
  return "";
}

function deriveKey(secret) {
  const s = String(secret || "");
  if (!s) return Buffer.alloc(0);
  let cached = keyCache.get(s);
  if (!cached) {
    cached = scryptSync(s, "dev-guild-account-kdf-v1", 32);
    if (keyCache.size > 32) keyCache.clear();
    keyCache.set(s, cached);
  }
  return cached;
}

function sealPayload(data, purpose, secret) {
  const key = deriveKey(secret);
  if (!key.length) return "";
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(Buffer.from(purpose));
  const ct = Buffer.concat([cipher.update(JSON.stringify(data), "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, ct]).toString("base64url");
}

function openPayload(raw, purpose, secret) {
  const key = deriveKey(secret);
  if (!raw || !key.length) return null;
  try {
    const buf = Buffer.from(String(raw), "base64url");
    if (buf.length < 29) return null;
    const iv = buf.subarray(0, 12);
    const tag = buf.subarray(12, 28);
    const ct = buf.subarray(28);
    const decipher = createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAAD(Buffer.from(purpose));
    decipher.setAuthTag(tag);
    const plain = Buffer.concat([decipher.update(ct), decipher.final()]).toString("utf8");
    return JSON.parse(plain);
  } catch {
    return null;
  }
}

function safeEqualStr(a, b) {
  const ab = Buffer.from(String(a || ""));
  const bb = Buffer.from(String(b || ""));
  return ab.length > 0 && ab.length === bb.length && timingSafeEqual(ab, bb);
}

export function sanitizeReturnTo(value) {
  const raw = String(value || "/").trim();
  if (!raw.startsWith("/") || raw.startsWith("//") || raw.includes("\\")) return "/";
  return raw.slice(0, 200);
}

export function resolvePublicOrigin(request, env) {
  const source = env || process.env;
  const configured = String(source.AUTH_PUBLIC_ORIGIN || source.NEXT_PUBLIC_APP_URL || "").trim().replace(/\/+$/, "");
  if (configured && /^https?:\/\//i.test(configured)) return configured;
  if (request) {
    try {
      const url = new URL(request.url);
      const proto = request.headers?.get("x-forwarded-proto") || url.protocol.replace(":", "");
      const host = request.headers?.get("x-forwarded-host") || request.headers?.get("host") || url.host;
      if (host) return `${proto}://${host}`;
      return url.origin;
    } catch {
      // fall through
    }
  }
  return "http://localhost:3000";
}

export function isProviderConfigured(provider, env) {
  const s = env || process.env;
  switch (provider) {
    case "github":
      return Boolean(String(s.GITHUB_OAUTH_CLIENT_ID || "").trim() && String(s.GITHUB_OAUTH_CLIENT_SECRET || "").trim());
    case "google":
      return Boolean(String(s.GOOGLE_OAUTH_CLIENT_ID || "").trim() && String(s.GOOGLE_OAUTH_CLIENT_SECRET || "").trim());
    case "apple": {
      const hasId = Boolean(String(s.APPLE_OAUTH_CLIENT_ID || "").trim());
      const hasDirectSecret = Boolean(String(s.APPLE_OAUTH_CLIENT_SECRET || "").trim());
      const hasKeyTriplet = Boolean(
        String(s.APPLE_TEAM_ID || "").trim() &&
        String(s.APPLE_KEY_ID || "").trim() &&
        String(s.APPLE_PRIVATE_KEY || "").trim(),
      );
      return hasId && (hasDirectSecret || hasKeyTriplet);
    }
    case "email": {
      const hasResend = Boolean(String(s.RESEND_API_KEY || "").trim() && String(s.AUTH_EMAIL_FROM || "").trim());
      const hasSmtp = Boolean(
        String(s.SMTP_HOST || "").trim() &&
        String(s.SMTP_USER || "").trim() &&
        String(s.SMTP_PASS || "").trim() &&
        String(s.AUTH_EMAIL_FROM || "").trim(),
      );
      return hasResend || hasSmtp;
    }
    case "phone": {
      const sid = String(s.TWILIO_ACCOUNT_SID || "").trim();
      const token = String(s.TWILIO_AUTH_TOKEN || "").trim();
      const from = String(s.TWILIO_FROM_NUMBER || "").trim();
      const verifySid = String(s.TWILIO_VERIFY_SERVICE_SID || "").trim();
      return Boolean(sid && token && (from || verifySid));
    }
    default:
      return false;
  }
}

export const AUTH_PROVIDER_SPECS = [
  {
    id: "github",
    label: "GitHub",
    type: "oauth",
    description: "Sign in with your GitHub account",
    envVars: ["GITHUB_OAUTH_CLIENT_ID", "GITHUB_OAUTH_CLIENT_SECRET"],
    optionalEnvVars: ["GITHUB_OAUTH_REDIRECT_URI"],
  },
  {
    id: "apple",
    label: "Apple",
    type: "oauth",
    description: "Sign in with Apple",
    envVars: ["APPLE_OAUTH_CLIENT_ID", "APPLE_OAUTH_CLIENT_SECRET (or APPLE_TEAM_ID + APPLE_KEY_ID + APPLE_PRIVATE_KEY)"],
    optionalEnvVars: ["APPLE_OAUTH_REDIRECT_URI"],
  },
  {
    id: "google",
    label: "Google",
    type: "oauth",
    description: "Sign in with Google",
    envVars: ["GOOGLE_OAUTH_CLIENT_ID", "GOOGLE_OAUTH_CLIENT_SECRET"],
    optionalEnvVars: ["GOOGLE_OAUTH_REDIRECT_URI"],
  },
  {
    id: "email",
    label: "Email",
    type: "otp",
    description: "One-time verification code sent to your email",
    envVars: ["RESEND_API_KEY + AUTH_EMAIL_FROM (or SMTP_HOST + SMTP_USER + SMTP_PASS + AUTH_EMAIL_FROM)"],
    optionalEnvVars: ["SMTP_PORT"],
  },
  {
    id: "phone",
    label: "Phone",
    type: "otp",
    description: "SMS verification code sent to your mobile number",
    envVars: ["TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN", "TWILIO_FROM_NUMBER (or TWILIO_VERIFY_SERVICE_SID)"],
    optionalEnvVars: [],
  },
];

export function getAuthProvidersStatus(env) {
  const s = env || process.env;
  const demo = isDemoMode(s);
  return AUTH_PROVIDER_SPECS.map((spec) => {
    const configured = isProviderConfigured(spec.id, s);
    return {
      ...spec,
      configured,
      available: configured || demo,
      demoFallback: !configured && demo,
    };
  });
}

// ---- Account session cookies -------------------------------------------------

export function sealAccountSession(profile, { env, now = Date.now(), ttlSeconds = ACCOUNT_SESSION_SECONDS } = {}) {
  const s = env || process.env;
  const secret = getAccountSigningSecret(s);
  if (!secret) return "";
  const iat = Math.floor(now / 1000);
  const exp = iat + ttlSeconds;
  const sid = randomBytes(16).toString("base64url");
  const clean = {
    sid,
    iat,
    exp,
    ep: sessionEpoch(s),
    id: String(profile.id || `acct_${sid.slice(0, 10)}`).slice(0, 80),
    provider: String(profile.provider || "email").slice(0, 24),
    name: String(profile.name || "Member").trim().slice(0, 60) || "Member",
    email: profile.email ? String(profile.email).trim().slice(0, 120) : "",
    phone: profile.phone ? String(profile.phone).trim().slice(0, 32) : "",
    handle: profile.handle ? String(profile.handle).trim().slice(0, 60) : "",
    avatar: profile.avatar ? String(profile.avatar).trim().slice(0, 300) : "",
    demo: Boolean(profile.demo),
  };
  return sealPayload(clean, ACCOUNT_PURPOSE, secret);
}

export function readAccountSession(raw, { env, now = Date.now() } = {}) {
  const s = env || process.env;
  const secret = getAccountSigningSecret(s);
  if (!raw || !secret) return null;
  const data = openPayload(raw, ACCOUNT_PURPOSE, secret);
  if (!data || typeof data.sid !== "string") return null;
  if (data.ep !== sessionEpoch(s)) return null;
  const nowSec = Math.floor(now / 1000);
  if (typeof data.exp !== "number" || data.exp <= nowSec) return null;
  const revExp = revokedAccountSids.get(data.sid);
  if (revExp && revExp > nowSec) return null;
  return {
    sid: data.sid,
    iat: data.iat,
    exp: data.exp,
    id: data.id,
    provider: data.provider,
    name: data.name,
    email: data.email || "",
    phone: data.phone || "",
    handle: data.handle || "",
    avatar: data.avatar || "",
    demo: Boolean(data.demo),
  };
}

export function revokeAccountSession(raw, { env, now = Date.now() } = {}) {
  const acct = readAccountSession(raw, { env, now });
  if (!acct) return false;
  revokedAccountSids.set(acct.sid, acct.exp);
  if (revokedAccountSids.size > 5000) {
    const first = revokedAccountSids.keys().next().value;
    revokedAccountSids.delete(first);
  }
  try {
    revokeSession(acct.sid, acct.exp, { env });
  } catch {
    // non-fatal if owner session file isn't writable in serverless demo
  }
  return true;
}

export function accountCookieOptions(maxAge = ACCOUNT_SESSION_SECONDS, env) {
  const s = env || process.env;
  return {
    httpOnly: true,
    sameSite: "lax",
    secure: s.NODE_ENV === "production",
    path: "/",
    maxAge,
  };
}

// ---- OAuth CSRF state cookies ------------------------------------------------

export function createOAuthState(provider, { returnTo = "/", env, now = Date.now() } = {}) {
  const s = env || process.env;
  const secret = getAccountSigningSecret(s);
  if (!secret) throw new Error("Account signing secret is not configured.");
  const nonce = randomBytes(24).toString("base64url");
  const iat = Math.floor(now / 1000);
  const exp = iat + OAUTH_STATE_SECONDS;
  const sealed = sealPayload(
    { provider, nonce, returnTo: sanitizeReturnTo(returnTo), iat, exp },
    OAUTH_STATE_PURPOSE,
    secret,
  );
  return { nonce, sealed };
}

export function verifyOAuthState(rawCookie, receivedState, expectedProvider, { env, now = Date.now() } = {}) {
  const s = env || process.env;
  const secret = getAccountSigningSecret(s);
  if (!rawCookie || !receivedState || !secret) return null;
  const data = openPayload(rawCookie, OAUTH_STATE_PURPOSE, secret);
  if (!data || data.provider !== expectedProvider) return null;
  const nowSec = Math.floor(now / 1000);
  if (typeof data.exp !== "number" || data.exp <= nowSec) return null;
  if (!safeEqualStr(data.nonce, receivedState)) return null;
  return {
    provider: data.provider,
    returnTo: sanitizeReturnTo(data.returnTo),
  };
}

// ---- OAuth authorize URL & token exchange ------------------------------------

export function oauthCallbackUrl(provider, origin, env) {
  const s = env || process.env;
  const overrideKey = `${provider.toUpperCase()}_OAUTH_REDIRECT_URI`;
  const override = String(s[overrideKey] || "").trim();
  if (override) return override;
  return `${origin.replace(/\/+$/, "")}/api/auth/oauth/${provider}/callback`;
}

export function buildOAuthAuthorizeUrl(provider, { state, origin, env } = {}) {
  const s = env || process.env;
  const redirectUri = oauthCallbackUrl(provider, origin, s);
  if (provider === "github") {
    const params = new URLSearchParams({
      client_id: String(s.GITHUB_OAUTH_CLIENT_ID || "").trim(),
      redirect_uri: redirectUri,
      scope: "read:user user:email",
      state,
    });
    return `https://github.com/login/oauth/authorize?${params.toString()}`;
  }
  if (provider === "google") {
    const params = new URLSearchParams({
      client_id: String(s.GOOGLE_OAUTH_CLIENT_ID || "").trim(),
      redirect_uri: redirectUri,
      response_type: "code",
      scope: "openid email profile",
      state,
      prompt: "select_account",
    });
    return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
  }
  if (provider === "apple") {
    const params = new URLSearchParams({
      client_id: String(s.APPLE_OAUTH_CLIENT_ID || "").trim(),
      redirect_uri: redirectUri,
      response_type: "code",
      response_mode: "form_post",
      scope: "name email",
      state,
    });
    return `https://appleid.apple.com/auth/authorize?${params.toString()}`;
  }
  throw new Error(`Unsupported OAuth provider: ${provider}`);
}

function buildAppleClientSecret(env, now = Date.now()) {
  const s = env || process.env;
  const direct = String(s.APPLE_OAUTH_CLIENT_SECRET || "").trim();
  if (direct) return direct;
  const teamId = String(s.APPLE_TEAM_ID || "").trim();
  const keyId = String(s.APPLE_KEY_ID || "").trim();
  const clientId = String(s.APPLE_OAUTH_CLIENT_ID || "").trim();
  const rawKey = String(s.APPLE_PRIVATE_KEY || "").trim().replace(/\\n/g, "\n");
  if (!teamId || !keyId || !clientId || !rawKey) {
    throw new Error("Apple OAuth client secret is not configured.");
  }
  const iat = Math.floor(now / 1000);
  const exp = iat + 300;
  const header = Buffer.from(JSON.stringify({ alg: "ES256", kid: keyId })).toString("base64url");
  const payload = Buffer.from(
    JSON.stringify({ iss: teamId, iat, exp, aud: "https://appleid.apple.com", sub: clientId }),
  ).toString("base64url");
  const signingInput = `${header}.${payload}`;
  const sig = createSign("SHA256").update(signingInput).sign({ key: rawKey, dsaEncoding: "ieee-p1363" });
  return `${signingInput}.${sig.toString("base64url")}`;
}

function decodeJwtPayload(jwt) {
  const parts = String(jwt || "").split(".");
  if (parts.length < 2) return null;
  try {
    return JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
  } catch {
    return null;
  }
}

export function demoProfileForProvider(provider, overrides = {}) {
  const map = {
    github: {
      id: "demo_github_user",
      provider: "github",
      name: "Octocat Demo",
      handle: "@octocat-demo",
      email: "octocat@demo.devguild.local",
      avatar: "/avatars/claude.webp",
      demo: true,
    },
    apple: {
      id: "demo_apple_user",
      provider: "apple",
      name: "Apple Demo User",
      handle: "apple-id-demo",
      email: "private-relay@demo.devguild.local",
      avatar: "/avatars/tay.webp",
      demo: true,
    },
    google: {
      id: "demo_google_user",
      provider: "google",
      name: "Google Demo User",
      handle: "google-demo",
      email: "developer@demo.devguild.local",
      avatar: "/avatars/gemini.webp",
      demo: true,
    },
  };
  return { ...(map[provider] || map.github), ...overrides, demo: true };
}

export async function exchangeOAuthCode(provider, code, { origin, env, fetchImpl = fetch, appleUser = null } = {}) {
  const s = env || process.env;
  const redirectUri = oauthCallbackUrl(provider, origin, s);

  if (!isProviderConfigured(provider, s)) {
    if (isDemoMode(s)) return demoProfileForProvider(provider);
    throw new Error(`${provider} OAuth is not configured on this server.`);
  }

  if (provider === "github") {
    const tokenRes = await fetchImpl("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json" },
      body: JSON.stringify({
        client_id: String(s.GITHUB_OAUTH_CLIENT_ID || "").trim(),
        client_secret: String(s.GITHUB_OAUTH_CLIENT_SECRET || "").trim(),
        code,
        redirect_uri: redirectUri,
      }),
    });
    const tokenData = await tokenRes.json();
    if (!tokenRes.ok || !tokenData.access_token) {
      throw new Error(tokenData.error_description || "GitHub token exchange failed.");
    }
    const userRes = await fetchImpl("https://api.github.com/user", {
      headers: {
        Authorization: `Bearer ${tokenData.access_token}`,
        Accept: "application/vnd.github+json",
        "User-Agent": "dev-guild-auth",
      },
    });
    const user = await userRes.json();
    if (!userRes.ok || !user.id) throw new Error("Could not load GitHub profile.");
    let email = user.email || "";
    if (!email) {
      const emailRes = await fetchImpl("https://api.github.com/user/emails", {
        headers: {
          Authorization: `Bearer ${tokenData.access_token}`,
          Accept: "application/vnd.github+json",
          "User-Agent": "dev-guild-auth",
        },
      }).catch(() => null);
      if (emailRes && emailRes.ok) {
        const emails = await emailRes.json().catch(() => []);
        const primary = Array.isArray(emails) ? emails.find((e) => e.primary && e.verified) || emails[0] : null;
        if (primary && primary.email) email = primary.email;
      }
    }
    return {
      id: `github_${user.id}`,
      provider: "github",
      name: user.name || user.login || "GitHub User",
      handle: user.login ? `@${user.login}` : "",
      email,
      avatar: user.avatar_url || "",
      demo: false,
    };
  }

  if (provider === "google") {
    const tokenRes = await fetchImpl("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: String(s.GOOGLE_OAUTH_CLIENT_ID || "").trim(),
        client_secret: String(s.GOOGLE_OAUTH_CLIENT_SECRET || "").trim(),
        code,
        grant_type: "authorization_code",
        redirect_uri: redirectUri,
      }),
    });
    const tokenData = await tokenRes.json();
    if (!tokenRes.ok || !tokenData.access_token) {
      throw new Error(tokenData.error_description || "Google token exchange failed.");
    }
    const userRes = await fetchImpl("https://openidconnect.googleapis.com/v1/userinfo", {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });
    const user = await userRes.json();
    if (!userRes.ok || !user.sub) throw new Error("Could not load Google profile.");
    return {
      id: `google_${user.sub}`,
      provider: "google",
      name: user.name || user.email || "Google User",
      handle: user.email || "",
      email: user.email || "",
      avatar: user.picture || "",
      demo: false,
    };
  }

  if (provider === "apple") {
    const clientSecret = buildAppleClientSecret(s);
    const tokenRes = await fetchImpl("https://appleid.apple.com/auth/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: String(s.APPLE_OAUTH_CLIENT_ID || "").trim(),
        client_secret: clientSecret,
        code,
        grant_type: "authorization_code",
        redirect_uri: redirectUri,
      }),
    });
    const tokenData = await tokenRes.json();
    if (!tokenRes.ok || !tokenData.id_token) {
      throw new Error(tokenData.error_description || tokenData.error || "Apple token exchange failed.");
    }
    const claims = decodeJwtPayload(tokenData.id_token);
    if (!claims || !claims.sub) throw new Error("Invalid Apple id_token.");
    const parsedName = appleUser && appleUser.name
      ? [appleUser.name.firstName, appleUser.name.lastName].filter(Boolean).join(" ").trim()
      : "";
    return {
      id: `apple_${claims.sub}`,
      provider: "apple",
      name: parsedName || (claims.email ? claims.email.split("@")[0] : "Apple User"),
      handle: claims.email || "apple-id",
      email: claims.email || (appleUser && appleUser.email) || "",
      avatar: "",
      demo: false,
    };
  }

  throw new Error(`Unsupported OAuth provider: ${provider}`);
}

// ---- Email & Phone OTP verification ------------------------------------------

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function normalizeEmail(raw) {
  const email = String(raw || "").trim().toLowerCase();
  if (!email || email.length > 254 || !EMAIL_RE.test(email)) return null;
  return email;
}

export function normalizePhone(raw) {
  const input = String(raw || "").trim();
  if (!input) return null;
  const cleaned = input.replace(/[\s().-]+/g, "");
  if (cleaned.startsWith("+")) {
    const digits = cleaned.slice(1);
    if (!/^\d{7,15}$/.test(digits)) return null;
    return `+${digits}`;
  }
  if (/^\d{10}$/.test(cleaned)) {
    return `+1${cleaned}`;
  }
  if (/^1\d{10}$/.test(cleaned)) {
    return `+${cleaned}`;
  }
  return null;
}

export function maskDestination(channel, destination) {
  if (channel === "email") {
    const [local, domain] = destination.split("@");
    if (!local || !domain) return "***";
    const visible = local.length <= 2 ? local[0] : local.slice(0, 2);
    return `${visible}***@${domain}`;
  }
  if (destination.length <= 4) return "***";
  return `${destination.slice(0, 2)}***${destination.slice(-4)}`;
}

function hashOtpCode(channel, destination, code, secret) {
  return createHmac("sha256", deriveKey(secret || "dev-guild-otp-fallback"))
    .update(`${channel}:${destination}:${code}`)
    .digest("hex");
}

function checkOtpRateLimit(bucketKey, now = Date.now()) {
  let entry = otpRateLimits.get(bucketKey);
  if (!entry || now - entry.windowStart >= OTP_RATE_WINDOW_MS) {
    entry = { windowStart: now, count: 0, lastAt: 0 };
    otpRateLimits.set(bucketKey, entry);
  }
  if (entry.lastAt && now - entry.lastAt < OTP_RESEND_COOLDOWN_MS) {
    return {
      ok: false,
      retryAfter: Math.max(1, Math.ceil((OTP_RESEND_COOLDOWN_MS - (now - entry.lastAt)) / 1000)),
      reason: "Please wait before requesting another code.",
    };
  }
  if (entry.count >= OTP_MAX_REQUESTS_PER_WINDOW) {
    return {
      ok: false,
      retryAfter: Math.max(1, Math.ceil((OTP_RATE_WINDOW_MS - (now - entry.windowStart)) / 1000)),
      reason: "Too many verification code requests. Try again later.",
    };
  }
  return { ok: true, entry };
}

function consumeOtpRateLimit(bucketKey, now = Date.now()) {
  let entry = otpRateLimits.get(bucketKey);
  if (!entry || now - entry.windowStart >= OTP_RATE_WINDOW_MS) {
    entry = { windowStart: now, count: 0, lastAt: 0 };
    otpRateLimits.set(bucketKey, entry);
  }
  entry.count += 1;
  entry.lastAt = now;
  if (otpRateLimits.size > 10_000) {
    otpRateLimits.delete(otpRateLimits.keys().next().value);
  }
}

async function deliverEmailOtp(destination, code, { env, fetchImpl = fetch } = {}) {
  const s = env || process.env;
  const from = String(s.AUTH_EMAIL_FROM || "").trim();
  const resendKey = String(s.RESEND_API_KEY || "").trim();
  if (resendKey && from) {
    const res = await fetchImpl("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [destination],
        subject: `Your Dev Guild verification code: ${code}`,
        text: `Your Dev Guild sign-in code is ${code}. It expires in 10 minutes. If you did not request this, you can ignore this email.`,
      }),
    });
    if (!res.ok) {
      const err = await res.text().catch(() => "");
      throw new Error(`Email delivery failed (${res.status}): ${err.slice(0, 120)}`);
    }
    return { delivery: "resend" };
  }
  throw new Error("Email OTP provider is not configured (set RESEND_API_KEY and AUTH_EMAIL_FROM).");
}

async function deliverSmsOtp(destination, code, { env, fetchImpl = fetch } = {}) {
  const s = env || process.env;
  const sid = String(s.TWILIO_ACCOUNT_SID || "").trim();
  const token = String(s.TWILIO_AUTH_TOKEN || "").trim();
  const from = String(s.TWILIO_FROM_NUMBER || "").trim();
  const verifySid = String(s.TWILIO_VERIFY_SERVICE_SID || "").trim();
  const auth = Buffer.from(`${sid}:${token}`).toString("base64");

  if (sid && token && from) {
    const res = await fetchImpl(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`, {
      method: "POST",
      headers: {
        Authorization: `Basic ${auth}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        To: destination,
        From: from,
        Body: `Your Dev Guild verification code is ${code}. It expires in 10 minutes.`,
      }),
    });
    if (!res.ok) {
      const err = await res.text().catch(() => "");
      throw new Error(`SMS delivery failed (${res.status}): ${err.slice(0, 120)}`);
    }
    return { delivery: "twilio-sms" };
  }
  if (sid && token && verifySid) {
    const res = await fetchImpl(`https://verify.twilio.com/v2/Services/${encodeURIComponent(verifySid)}/Verifications`, {
      method: "POST",
      headers: {
        Authorization: `Basic ${auth}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({ To: destination, Channel: "sms" }),
    });
    if (!res.ok) {
      const err = await res.text().catch(() => "");
      throw new Error(`Twilio Verify failed (${res.status}): ${err.slice(0, 120)}`);
    }
    return { delivery: "twilio-verify" };
  }
  throw new Error("SMS OTP provider is not configured (set TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and TWILIO_FROM_NUMBER).");
}

export async function requestOtpChallenge({ channel, destination, clientKey = "local", env, now = Date.now(), fetchImpl = fetch } = {}) {
  const s = env || process.env;
  if (channel !== "email" && channel !== "phone") {
    return { ok: false, status: 400, error: "Choose email or phone." };
  }
  const normalized = channel === "email" ? normalizeEmail(destination) : normalizePhone(destination);
  if (!normalized) {
    return {
      ok: false,
      status: 400,
      error: channel === "email"
        ? "Enter a valid email address."
        : "Enter a valid phone number (e.g. +14155550199).",
    };
  }

  const configured = isProviderConfigured(channel, s);
  const demo = isDemoMode(s);
  if (!configured && !demo) {
    return {
      ok: false,
      status: 503,
      error: channel === "email"
        ? "Email verification is not configured on this server."
        : "SMS verification is not configured on this server.",
    };
  }

  const ipCheck = checkOtpRateLimit(`ip:${channel}:${clientKey}`, now);
  if (!ipCheck.ok) return { ok: false, status: 429, retryAfter: ipCheck.retryAfter, error: ipCheck.reason };
  const destCheck = checkOtpRateLimit(`dest:${channel}:${normalized}`, now);
  if (!destCheck.ok) return { ok: false, status: 429, retryAfter: destCheck.retryAfter, error: destCheck.reason };

  const code = String(randomInt(100000, 1000000));
  const secret = getAccountSigningSecret(s);
  const codeHash = hashOtpCode(channel, normalized, code, secret);

  let delivery = "demo";
  if (configured) {
    try {
      const sent = channel === "email"
        ? await deliverEmailOtp(normalized, code, { env: s, fetchImpl })
        : await deliverSmsOtp(normalized, code, { env: s, fetchImpl });
      delivery = sent.delivery;
    } catch (err) {
      return { ok: false, status: 502, error: err.message || "Could not send verification code." };
    }
  }

  consumeOtpRateLimit(`ip:${channel}:${clientKey}`, now);
  consumeOtpRateLimit(`dest:${channel}:${normalized}`, now);

  const key = `${channel}:${normalized}`;
  otpChallenges.set(key, {
    channel,
    destination: normalized,
    codeHash,
    delivery,
    demo: !configured && demo,
    createdAt: now,
    expiresAt: now + OTP_TTL_MS,
    attempts: 0,
  });
  if (otpChallenges.size > 10_000) {
    otpChallenges.delete(otpChallenges.keys().next().value);
  }

  return {
    ok: true,
    status: 200,
    channel,
    maskedDestination: maskDestination(channel, normalized),
    expiresInSeconds: Math.floor(OTP_TTL_MS / 1000),
    demo: !configured && demo,
    ...(delivery === "demo" ? { demoCode: code } : {}),
  };
}

export async function verifyOtpChallenge({ channel, destination, code, name = "", env, now = Date.now(), fetchImpl = fetch } = {}) {
  const s = env || process.env;
  if (channel !== "email" && channel !== "phone") {
    return { ok: false, status: 400, error: "Choose email or phone." };
  }
  const normalized = channel === "email" ? normalizeEmail(destination) : normalizePhone(destination);
  if (!normalized) {
    return { ok: false, status: 400, error: "Invalid email or phone number." };
  }
  const cleanCode = String(code || "").replace(/\s+/g, "");
  if (!/^\d{6}$/.test(cleanCode)) {
    return { ok: false, status: 400, error: "Enter the 6-digit verification code." };
  }

  const key = `${channel}:${normalized}`;
  const challenge = otpChallenges.get(key);
  if (!challenge) {
    return { ok: false, status: 401, error: "No active verification code found. Request a new code." };
  }
  if (challenge.expiresAt <= now) {
    otpChallenges.delete(key);
    return { ok: false, status: 401, error: "Verification code expired. Request a new code." };
  }
  if (challenge.attempts >= OTP_MAX_VERIFY_ATTEMPTS) {
    otpChallenges.delete(key);
    return { ok: false, status: 429, error: "Too many wrong codes. Request a new verification code." };
  }

  challenge.attempts += 1;

  let matched = false;
  if (challenge.delivery === "twilio-verify") {
    const sid = String(s.TWILIO_ACCOUNT_SID || "").trim();
    const token = String(s.TWILIO_AUTH_TOKEN || "").trim();
    const verifySid = String(s.TWILIO_VERIFY_SERVICE_SID || "").trim();
    const auth = Buffer.from(`${sid}:${token}`).toString("base64");
    const res = await fetchImpl(`https://verify.twilio.com/v2/Services/${encodeURIComponent(verifySid)}/VerificationCheck`, {
      method: "POST",
      headers: {
        Authorization: `Basic ${auth}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({ To: normalized, Code: cleanCode }),
    });
    const data = await res.json().catch(() => ({}));
    matched = Boolean(res.ok && data.status === "approved");
  } else {
    const secret = getAccountSigningSecret(s);
    const expected = hashOtpCode(channel, normalized, cleanCode, secret);
    matched = safeEqualStr(challenge.codeHash, expected);
  }

  if (!matched) {
    const remaining = Math.max(0, OTP_MAX_VERIFY_ATTEMPTS - challenge.attempts);
    if (remaining === 0) otpChallenges.delete(key);
    return {
      ok: false,
      status: remaining === 0 ? 429 : 401,
      error: remaining === 0
        ? "Too many wrong codes. Request a new verification code."
        : `Incorrect verification code (${remaining} attempts left).`,
    };
  }

  otpChallenges.delete(key);
  const idDigest = createHmac("sha256", "dev-guild-account-id").update(`${channel}:${normalized}`).digest("hex").slice(0, 16);
  const defaultName = channel === "email"
    ? normalized.split("@")[0].replace(/[._-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()).slice(0, 40)
    : `Phone ${normalized.slice(-4)}`;

  const account = {
    id: `${channel}_${idDigest}`,
    provider: channel,
    name: String(name || "").trim().slice(0, 60) || defaultName,
    email: channel === "email" ? normalized : "",
    phone: channel === "phone" ? normalized : "",
    handle: maskDestination(channel, normalized),
    avatar: "",
    demo: Boolean(challenge.demo),
  };

  return { ok: true, status: 200, account };
}

export function resetOtpStateForTest() {
  otpChallenges.clear();
  otpRateLimits.clear();
  revokedAccountSids.clear();
}
