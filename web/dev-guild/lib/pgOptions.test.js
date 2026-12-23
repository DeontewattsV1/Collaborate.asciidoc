import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import tls from "node:tls";
import { describe, it } from "node:test";
import { BUNDLED_CA_PATH, extraPgCa, isTransactionPooler, pgPoolOptions, shouldUseSsl, stripSslMode } from "./pgOptions.js";

const URL_SESSION = "postgresql://user:pass@aws-2-us-east-1.pooler.supabase.com:5432/postgres?sslmode=require";
const URL_TX = "postgresql://user:pass@aws-2-us-east-1.pooler.supabase.com:6543/postgres?sslmode=require";

describe("isTransactionPooler", () => {
  it("detects port 6543 and pgbouncer=true", () => {
    assert.equal(isTransactionPooler(URL_SESSION), false);
    assert.equal(isTransactionPooler(URL_TX), true);
    assert.equal(isTransactionPooler(URL_SESSION + "&pgbouncer=true"), true);
    assert.equal(isTransactionPooler(""), false);
  });
});

describe("pgPoolOptions", () => {
  it("requires a connection string", () => {
    assert.throws(() => pgPoolOptions(""), /connection string/);
  });

  it("keeps a small pool on the session pooler and one connection on the transaction pooler", () => {
    const session = pgPoolOptions(URL_SESSION);
    assert.equal(session.max, 3);
    assert.equal(session.connectionString, stripSslMode(URL_SESSION));
    assert.equal(session.connectionString.includes("sslmode"), false);
    assert.equal(session.ssl.rejectUnauthorized, true);
    assert.ok(session.ssl.ca.some((entry) => String(entry).includes("Supabase Root 2021 CA") || String(entry).includes("MIIDxDCCAqygAwIBAgIUbLxMod62P2ktCiAkxnKJwtE9VPYw")));
    const tx = pgPoolOptions(URL_TX);
    assert.equal(tx.max, 1);
    const custom = pgPoolOptions(URL_TX, { max: 2, idleTimeoutMillis: 1_000 });
    assert.equal(custom.max, 2);
    assert.equal(custom.idleTimeoutMillis, 1_000);
  });

  it("extends the default trust store with the bundled CA (does not replace it)", () => {
    const opts = pgPoolOptions(URL_SESSION);
    assert.ok(Array.isArray(opts.ssl.ca));
    assert.ok(opts.ssl.ca.length > tls.rootCertificates.length);
    const bundled = extraPgCa({});
    assert.ok(bundled.length >= 1);
    assert.equal(typeof BUNDLED_CA_PATH, "string");
    assert.match(bundled[0], /BEGIN CERTIFICATE/);
    assert.match(bundled.join("\n"), /MIIDxDCCAqygAwIBAgIUbLxMod62P2ktCiAkxnKJwtE9VPYw/);
  });

  it("also reads NODE_EXTRA_CA_CERTS", () => {
    const dir = mkdtempSync(join(tmpdir(), "pgca-"));
    const path = join(dir, "extra.crt");
    writeFileSync(path, "-----BEGIN CERTIFICATE-----\nMIIBdummy-not-parsed-here\n-----END CERTIFICATE-----\n");
    const extras = extraPgCa({ NODE_EXTRA_CA_CERTS: path });
    assert.ok(extras.some((t) => t.includes("MIIBdummy-not-parsed-here")));
  });
});

describe("stripSslMode", () => {
  it("removes sslmode without rewriting userinfo", () => {
    assert.equal(
      stripSslMode("postgresql://user:p%40ss@host:5432/postgres?sslmode=require"),
      "postgresql://user:p%40ss@host:5432/postgres",
    );
    assert.equal(
      stripSslMode("postgresql://user:p@host/db?sslmode=require&foo=1"),
      "postgresql://user:p@host/db?foo=1",
    );
    assert.equal(stripSslMode("postgresql://user:p@host/db"), "postgresql://user:p@host/db");
  });
});

describe("shouldUseSsl", () => {
  it("is off for local CI-style URLs and on for the Supabase pooler", () => {
    assert.equal(shouldUseSsl("postgres://guild:guild-ci-only@localhost:5432/guild_test"), false);
    assert.equal(shouldUseSsl("postgresql://u:p@127.0.0.1:5432/db"), false);
    assert.equal(shouldUseSsl(URL_SESSION), true);
    assert.equal(shouldUseSsl(URL_TX), true);
    const local = pgPoolOptions("postgres://guild:guild-ci-only@localhost:5432/guild_test");
    assert.equal(local.ssl, undefined);
    assert.equal(local.connectionString, "postgres://guild:guild-ci-only@localhost:5432/guild_test");
  });
});
