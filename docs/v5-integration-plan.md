# Collaborate Asciidoc v5 — Staging Setup & Integration Plan

<p align="center"><img src="../assets/brand/dev-tools-avatar.svg" alt="Dev Tools Avatar" width="72" height="72"></p>

Status: **production hold** for optional Amazon S3. The live web app already
runs on Fly and Vercel with Supabase Postgres.

This package is a local staging reference for the v5 behavior (roles, cursor
pagination, fail-closed scanning, private object storage, persona isolation).
It preserves the v4.1 web UI and contact catalog as a SQLite fixture and is
not a second production stack. Do not expose `staging/` to the internet.

## Current production

| Piece | Live path |
|---|---|
| Web app (rooms, sign-in, secrets vault) | [collaborate-asciidoc.vercel.app](https://collaborate-asciidoc.vercel.app) (Vercel Hobby, non-commercial use) and [collaborate-asciidoc.fly.dev](https://collaborate-asciidoc.fly.dev) (Fly) |
| Agent terminal and `/data` volume | Fly only |
| Room store | Supabase Postgres (`GUILD_STORE=postgres`). Migrations 001 (rooms), 002 (identities/memberships), and 003 (secrets) are applied |
| Attachments | Private Cloudflare R2 bucket `collaborate-staging`, over the S3 API. Uploads fail closed until R2 and a malware scanner are configured. See [DEPLOYMENT.md](DEPLOYMENT.md) and [VERCEL.md](VERCEL.md) |
| Amazon S3 | Optional reference only. [`infra/private-bucket.yaml`](../infra/private-bucket.yaml) is **not** deployed by CI, Fly, or Vercel. Provisioning a bucket needs an AWS account and can incur charges beyond the free tier |

## What is already in the Next.js app

`web/dev-guild/lib/rooms/authz.js` already enforces the v5 rules against
Postgres (this was ported earlier; the SQLite package is the reference, not
the runtime):

- Identities authenticate with an opaque credential; only its SHA-256 hash is stored.
- Membership checks run in the same transaction as the write they guard.
- Roles: owner (read, send, upload, download, grant, revoke); member (read, send, upload, download); viewer (read, download).
- Cursor pagination of 200 messages (`HISTORY_PAGE`). Routes do not accept a larger limit.
- Personas are not identities and cannot be granted membership.

`lib/rooms/scanner.js` is the fail-closed ClamAV adapter (clamd or `clamscan`).
`lib/rooms/storage.js` is the private object adapter: R2 when configured, or
optional AWS S3 only when `COLLAB_S3_UPLOADS` is explicitly enabled. Otherwise
uploads stay fail-closed (no local or public fallback).

The SQLite package in `staging/` is not imported by the running app.

## 1. Local staging verification (Python 3.10+)

No third-party dependencies. From the repository root:

```bash
python3 -m unittest discover -s staging -t . -p 'test_*.py'
```

Expected result: 8/8 tests passing, 0 failures. Scanner and S3 clients are
mocked. The same command runs in `scripts/check.sh` (the `go-verify` CI check).

## 2. Private S3 provisioning (owner approval required)

1. Validate [`infra/private-bucket.yaml`](../infra/private-bucket.yaml)
   (`cfn-lint` if available). The template already uses `Principal: "*"`,
   `Action: s3:*`, and `DenyInsecureTransport` with
   `aws:SecureTransport: false`. Do not apply a garbled copy of this template.
2. After owner approval and a cost review in a dedicated AWS account, an
   operator may apply the stack. This repository never does that automatically.
3. Replace `REPLACE_WITH_STAGING_BUCKET_NAME` in
   [`infra/iam-staging-storage-policy.json`](../infra/iam-staging-storage-policy.json)
   (the object resource must end in `/staging/rooms/*`) and attach it only to
   a dedicated staging runtime role.
4. To point the Next.js app at that bucket instead of R2, set
   `COLLAB_S3_UPLOADS=true`, `COLLAB_S3_BUCKET`, and `AWS_DEFAULT_REGION`, and
   use the default AWS credential chain. Leave this off unless you have
   explicitly chosen AWS S3 over R2. When R2 is configured, it still takes
   precedence.

## 3. ClamAV engine verification

On a restricted scanner host or container:

1. Install ClamAV and update signatures via `freshclam`.
2. Configure `CLAMD_HOST` or `CLAMSCAN_PATH`. Uploads stay disabled (HTTP 503)
   until a scanner is configured.
3. Verify a clean synthetic file is accepted and the harmless EICAR test
   string is rejected.
4. Encrypted archives, over-limit archives, timeouts, and a missing scanner
   binary must all fail closed.

## 4. Next.js (`web/dev-guild`) integration — status

- [x] `lib/roomStore/index.js` already selects `postgresStore` when
      `GUILD_STORE=postgres`. Durable room membership and messages go through
      `lib/rooms/authz.js` on Postgres, not the global `/tmp` `lib/store.js`.
- [x] `scripts/migrate-guild-db.mjs` and contract tests against
      `GUILD_TEST_DATABASE_URL` (CI provides disposable Postgres; never
      production).
- [x] Route-level identity and membership checks, transactional with writes.
- [x] AI character personas strictly decoupled from user identities and permissions.
- [x] Cursor pagination, 200 messages per page.
- [x] Fail-closed uploads (no scanner or no storage means no upload).
- [x] Optional AWS S3 adapter behind `COLLAB_S3_UPLOADS` (disabled by default).
- Validate with `npm test`, `npm run build`, and `scripts/check.sh` in a
  narrow PR with path claims per [`AGENTS.md`](../AGENTS.md).

## 5. Native iOS client (Xcode + iOS 26 SDK)

[`native/ios/CollaborateApp.swift`](../native/ios/CollaborateApp.swift) is a
local UI prototype (iOS 17+, Liquid Glass on iOS 26). It is not compiled in
this repository and is not connected to backend auth, messaging, or uploads.

1. Create an iOS App (SwiftUI) project in Xcode with deployment target iOS 17+.
2. Use `native/ios/CollaborateApp.swift` as the app entry point.
3. Build and test both the iOS 26+ `GlassEffectContainer` / `glassEffect()`
   branch and the Reduce Transparency / iOS 17–25 `.regularMaterial` fallback.
4. Before any release, wire `URLSession` HTTPS networking, Keychain session
   storage, and server-side membership enforcement.

The supported mobile path today is the web app PWA: open the Vercel or Fly
site in iPhone Safari and use Add to Home Screen. See
[`native/ios/README.md`](../native/ios/README.md).
