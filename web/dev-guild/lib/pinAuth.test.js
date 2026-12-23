import test from "node:test";
import assert from "node:assert/strict";
import { hashPin, isPinAuthEnabled, isPinFormat, pinAuthMethods, verifyPin } from "./pinAuth.js";

const TOKEN = "test-owner-token-with-enough-length";
const PIN = "135790";

function envWith(extra = {}) {
  return { GUILD_OWNER_TOKEN: TOKEN, GUILD_PIN_HASH: hashPin(PIN, TOKEN), ...extra };
}

test("the stored hash never contains the PIN and is salted", () => {
  const a = hashPin(PIN, TOKEN);
  const b = hashPin(PIN, TOKEN);
  assert.ok(a.startsWith("scrypt1:"));
  assert.ok(!a.includes(PIN));
  assert.notEqual(a, b, "random salt makes each hash different");
});

test("the right PIN verifies; wrong, short, long and non-numeric PINs do not", () => {
  const env = envWith();
  assert.equal(verifyPin(PIN, env), true);
  for (const bad of ["135791", "13579", "1357900", "abcdef", "", null, undefined, "135 790", 135790.5]) {
    assert.equal(verifyPin(bad, env), false, String(bad));
  }
});

test("fails closed without a configured hash, a session key, or with a malformed hash", () => {
  assert.equal(isPinAuthEnabled({ GUILD_OWNER_TOKEN: TOKEN }), false);
  assert.equal(isPinAuthEnabled({ GUILD_PIN_HASH: hashPin(PIN, TOKEN) }), false);
  assert.equal(isPinAuthEnabled(envWith({ GUILD_PIN_HASH: "nonsense" })), false);
  assert.equal(verifyPin(PIN, { GUILD_OWNER_TOKEN: TOKEN }), false);
  assert.equal(verifyPin(PIN, envWith({ GUILD_PIN_HASH: "scrypt1:AAAA:BBBB" })), false);
  assert.deepEqual(pinAuthMethods({}), { pin: false });
  assert.deepEqual(pinAuthMethods(envWith()), { pin: true });
});

test("a hash made under another session key does not verify (pepper)", () => {
  assert.equal(verifyPin(PIN, { GUILD_OWNER_TOKEN: "some-other-token", GUILD_PIN_HASH: hashPin(PIN, TOKEN) }), false);
});

test("PIN format and hashing input checks", () => {
  assert.equal(isPinFormat("000000"), true);
  assert.equal(isPinFormat("12345"), false);
  assert.throws(() => hashPin("12345", TOKEN));
  assert.throws(() => hashPin(PIN, ""));
});
