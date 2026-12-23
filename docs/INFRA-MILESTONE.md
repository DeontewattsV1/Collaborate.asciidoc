# Infrastructure milestone register

<p align="center"><img src="../assets/brand/dev-tools-avatar.svg" alt="Dev Tools Avatar" width="72" height="72"></p>

Status of connecting the Dev Guild web app to durable, authorized services.
This is a verification register, not a claim that production work is finished.

**Provisioning HOLD.** This repository must not create, alter, or destroy AWS,
Fly, Supabase, or R2 resources. The optional CloudFormation template in
[`infra/private-bucket.yaml`](../infra/private-bucket.yaml) is reference-only
and has **not** been deployed. Live hosting changes stay behind human review.

Recorded 29 November 2026 (America/Los_Angeles).

## What landed on `main` (PRs #101–#110)

| PR | What it did | Status |
|---|---|---|
| [#101](https://github.com/DeontewattsV1/Collaborate.asciidoc/pull/101) | Wired the existing Postgres room store into `lib/store.js` when `GUILD_STORE=postgres` and `DATABASE_URL` are set (otherwise in-memory + `/tmp` is unchanged). Migration `002` adds identities, memberships, attachments, and send idempotency. `/api/rooms/*` enforces owner/member/viewer in the same transaction as the write. ClamAV fail-closed scanner and an S3-compatible adapter pointed at **private Cloudflare R2** (not AWS). Native SwiftUI reference client added, not compiled, not connected to the backend. | Merged. Adapter and scanner tests use mocks. Real ClamAV and a live R2/S3 upload path were **not run** in that PR. |
| [#102](https://github.com/DeontewattsV1/Collaborate.asciidoc/pull/102) | Fly.io helper files for hosting the web app. | Merged. |
| [#103](https://github.com/DeontewattsV1/Collaborate.asciidoc/pull/103) | One Fly machine serves the web app and `agentterm`. | Merged. |
| [#104](https://github.com/DeontewattsV1/Collaborate.asciidoc/pull/104) | Docs aligned to the Fly-hosted setup. | Merged. |
| [#105](https://github.com/DeontewattsV1/Collaborate.asciidoc/pull/105) | Guild cards for the 11 guild agents (product, not infra). | Merged. |
| [#106](https://github.com/DeontewattsV1/Collaborate.asciidoc/pull/106) | Secure secret drop: redaction, encrypted vault, grants, verify and sync. | Merged. Needs `SECRETS_MASTER_KEY` and Postgres. |
| [#107](https://github.com/DeontewattsV1/Collaborate.asciidoc/pull/107) | Collaborate Check action and isolated public playground. | Merged. |
| [#109](https://github.com/DeontewattsV1/Collaborate.asciidoc/pull/109) | Session sealing and expiry, login throttle, security headers, non-root Fly image, CI Postgres, live ruleset check. | Merged. [`docs/DEPLOYMENT.md`](DEPLOYMENT.md) records the Fly app using a free **Supabase** Postgres project. |
| [#110](https://github.com/DeontewattsV1/Collaborate.asciidoc/pull/110) | Send each security header once; throttle IPv6 logins per `/64`. | Merged. |

There is no PR #108 in this series. Later merges (#111, #112) are workflow rename and mascot cards; they are not part of this infra register.

`createRoomStore()` in `lib/roomStore/index.js` remains a factory for scripts and tests. Application routes use `postgresStore()` from `lib/store.js`, and `/api/rooms/*` uses its own `pg.Pool`. Demo mode (`GUILD_DEMO=1`) never reads or writes Postgres.

## What this follow-up adds

- Owner passphrase login and invite-join **provision or look up** a hashed identity and a `guild` room membership through `lib/rooms/authz.js` when `GUILD_STORE=postgres`. Otherwise the calls are a no-op. Demo mode is unchanged (login and invites already return 401; `usesPostgres()` is also false). The owner passphrase is not stored; a derived credential is hashed at rest. Personas added as catalog characters still do not become identities.
- This register, and a correction so [`docs/DEV-GUILD.md`](DEV-GUILD.md) agrees with [`docs/DEPLOYMENT.md`](DEPLOYMENT.md) that hosted Postgres **is in use** on the Fly app (Supabase), not “implemented but unused.”
- Optional [`infra/private-bucket.yaml`](../infra/private-bucket.yaml) (private, AES-256, block public access, TLS-only, versioning, BucketOwnerEnforced, Retain). **Not deployed.** Live attachment storage remains R2.

## Remaining gaps

| Item | Status |
|---|---|
| Hosted Postgres | **In use** on the live Fly app: free Supabase project, session pooler, `GUILD_STORE=postgres`. Not Fly managed Postgres. This PR does not change that deployment. |
| Private object storage | **Configured** for the live app as private R2 bucket `collaborate-staging`, over the S3 API. AWS S3 + CloudFormation is optional and undeployed. |
| ClamAV / clamd | Adapter implemented and mock-tested. **No real engine is hosted** (clamd needs about 1–1.5 GB RAM; the Fly machine has 256 MB). Uploads stay fail-closed (503) until a scanner is configured. Real EICAR testing is **NOT RUN**. |
| Browser auth vs rooms API | Login and invite-join now create hashed identities and memberships when Postgres is on. The browser still uses the owner passphrase cookie and invite codes, not OIDC. A rooms-API Bearer token is not issued to the browser in this change. Keycloak / OIDC remains planned. |
| `createRoomStore()` factory | Still not the route entry point (same as after #101). |
| Native iOS client | Reference SwiftUI source only. Xcode / simulator / device build **NOT RUN**. Not connected to the backend. The free mobile path is the PWA. |
| AWS provisioning | **NOT RUN** and on HOLD. |

## Verification

| Check | Result |
|---|---|
| `web/dev-guild` unit tests for session-identity linking (in-memory fake DB; no secrets logged) | Run in this PR |
| Authz / scanner / storage mock tests | Existing tests, run in this PR |
| Store contract and authz tests against Postgres | Run only when `GUILD_TEST_DATABASE_URL` is set; skipped in default CI unless that secret is present. Never use production `DATABASE_URL` for tests |
| Real ClamAV engine | **NOT RUN** |
| CloudFormation validate / deploy | **NOT RUN** (template is not to be applied) |
| Live S3 or R2 upload through this change | **NOT RUN** |
| Xcode / iOS build | **NOT RUN** |
| Provisioning of AWS, Fly, Supabase, or R2 | **NOT RUN** and must not be |

See also [`DEPLOYMENT.md`](DEPLOYMENT.md) for the live Fly topology and [`DEV-GUILD.md`](DEV-GUILD.md) for how durable rooms and uploads behave.
