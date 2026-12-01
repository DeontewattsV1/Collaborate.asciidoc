import test from "node:test";
import assert from "node:assert/strict";
import { allowedEmails, isSupabaseAuthEnabled, signInWithPassword, supabaseAuthMethods } from "./supabaseAuth.js";

const env = {
  SUPABASE_URL: "https://abc.supabase.co/",
  SUPABASE_PUBLISHABLE_KEY: "sb_publishable_x",
  GUILD_ALLOWED_EMAILS: "Owner@Example.com, other@example.com",
};

function fakeFetch(status, body, calls = []) {
  return async (url, init) => {
    calls.push({ url, init });
    return { status, ok: status >= 200 && status < 300, json: async () => body };
  };
}

test("sign-in is off unless url, key and allowlist are all set", () => {
  assert.equal(isSupabaseAuthEnabled(env), true);
  assert.equal(isSupabaseAuthEnabled({ ...env, GUILD_ALLOWED_EMAILS: "" }), false);
  assert.equal(isSupabaseAuthEnabled({ ...env, SUPABASE_PUBLISHABLE_KEY: "" }), false);
  assert.equal(isSupabaseAuthEnabled({ ...env, SUPABASE_URL: "http://insecure.example" }), false);
  assert.deepEqual(supabaseAuthMethods({}), { supabase: false });
  assert.deepEqual(allowedEmails(env), ["owner@example.com", "other@example.com"]);
});

test("an allowlisted, confirmed user signs in", async () => {
  const calls = [];
  const out = await signInWithPassword({
    email: " OWNER@example.com ",
    password: "pw",
    env,
    fetchImpl: fakeFetch(200, { user: { email: "owner@example.com", email_confirmed_at: "2026-01-01" } }, calls),
  });
  assert.deepEqual(out, { ok: true, email: "owner@example.com" });
  assert.equal(calls[0].url, "https://abc.supabase.co/auth/v1/token?grant_type=password");
});

test("a valid Supabase user who is not allowlisted never reaches Supabase", async () => {
  const calls = [];
  const out = await signInWithPassword({ email: "stranger@example.com", password: "pw", env, fetchImpl: fakeFetch(200, { user: { email: "stranger@example.com", email_confirmed_at: "x" } }, calls) });
  assert.equal(out.ok, false);
  assert.equal(calls.length, 0);
});

test("wrong password, unconfirmed email, mismatched email and outages are refused", async () => {
  assert.equal((await signInWithPassword({ email: "owner@example.com", password: "bad", env, fetchImpl: fakeFetch(400, {}) })).error, "invalid");
  assert.equal((await signInWithPassword({ email: "owner@example.com", password: "pw", env, fetchImpl: fakeFetch(200, { user: { email: "owner@example.com" } }) })).error, "denied");
  assert.equal((await signInWithPassword({ email: "owner@example.com", password: "pw", env, fetchImpl: fakeFetch(200, { user: { email: "other@example.com", email_confirmed_at: "x" } }) })).error, "denied");
  assert.equal((await signInWithPassword({ email: "owner@example.com", password: "pw", env, fetchImpl: fakeFetch(500, {}) })).error, "failed");
  assert.equal((await signInWithPassword({ email: "owner@example.com", password: "pw", env, fetchImpl: async () => { throw new Error("net"); } })).error, "failed");
  assert.equal((await signInWithPassword({ email: "owner@example.com", password: "pw", env: {} })).error, "disabled");
  assert.equal((await signInWithPassword({ email: "", password: "", env })).error, "invalid");
});
