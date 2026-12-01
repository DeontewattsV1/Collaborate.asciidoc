// Supabase Auth sign-in for the owner. The browser posts an email and
// password to /api/login; the server checks them against Supabase Auth
// (/auth/v1/token?grant_type=password), requires a confirmed email that is on
// GUILD_ALLOWED_EMAILS, and only then issues the sealed owner cookie. The
// allowlist is the access control: Supabase sign-ups can stay open or closed
// without ever granting access to the guild.
// GUILD_OWNER_TOKEN is no longer typed by anyone; it is the server-side key
// that seals session cookies and the bearer secret for scripts.

const FETCH_MS = 10_000;

function read(env, name) {
  return String((env || process.env)[name] || "").trim();
}

export function supabaseUrl(env) {
  const url = read(env, "SUPABASE_URL").replace(/\/+$/, "");
  return /^https:\/\/[a-z0-9.-]+$/i.test(url) ? url : "";
}

export function supabaseKey(env) {
  return read(env, "SUPABASE_PUBLISHABLE_KEY") || read(env, "SUPABASE_ANON_KEY");
}

export function allowedEmails(env) {
  return read(env, "GUILD_ALLOWED_EMAILS")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export function isEmailAllowed(email, env) {
  const e = String(email || "").trim().toLowerCase();
  return Boolean(e) && allowedEmails(env).includes(e);
}

// Sign-in is on only when the project URL, a publishable key, and a
// non-empty allowlist are all set. Anything less means nobody can sign in.
export function isSupabaseAuthEnabled(env) {
  return Boolean(supabaseUrl(env) && supabaseKey(env) && allowedEmails(env).length);
}

export function supabaseAuthMethods(env) {
  return { supabase: isSupabaseAuthEnabled(env) };
}

// Returns { ok: true, email } or { ok: false, error } where error is one of
// "disabled", "invalid", "denied", "failed". fetchImpl is injectable for tests.
export async function signInWithPassword({ email, password, env, fetchImpl = fetch } = {}) {
  if (!isSupabaseAuthEnabled(env)) return { ok: false, error: "disabled" };
  const mail = String(email || "").trim().toLowerCase();
  const pass = String(password || "");
  if (!mail || mail.length > 254 || !pass || pass.length > 256) return { ok: false, error: "invalid" };
  // Check the allowlist first so a stranger's credentials are never even sent.
  if (!isEmailAllowed(mail, env)) return { ok: false, error: "invalid" };
  let res;
  try {
    res = await fetchImpl(`${supabaseUrl(env)}/auth/v1/token?grant_type=password`, {
      method: "POST",
      headers: { apikey: supabaseKey(env), "content-type": "application/json" },
      body: JSON.stringify({ email: mail, password: pass }),
      signal: AbortSignal.timeout(FETCH_MS),
    });
  } catch {
    return { ok: false, error: "failed" };
  }
  if (res.status === 400 || res.status === 401 || res.status === 422) return { ok: false, error: "invalid" };
  if (!res.ok) return { ok: false, error: "failed" };
  let data;
  try {
    data = await res.json();
  } catch {
    return { ok: false, error: "failed" };
  }
  const user = data && data.user;
  const got = String((user && user.email) || "").trim().toLowerCase();
  const confirmed = Boolean(user && (user.email_confirmed_at || user.confirmed_at));
  if (!got || got !== mail || !confirmed) return { ok: false, error: "denied" };
  if (!isEmailAllowed(got, env)) return { ok: false, error: "denied" };
  return { ok: true, email: got };
}
