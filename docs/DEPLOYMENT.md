# Current deployment

<p align="center"><img src="../assets/brand/dev-tools-avatar.svg" alt="Dev Tools Avatar" width="72" height="72"></p>

This is the hosted setup as of 27 November 2026 (updated after the
audit fixes: Supabase Postgres and the secret vault are live). It is the source of truth
for where Collaborate runs today. Optional and unused platforms are listed
at the end so older docs are not mistaken for the live path.

On 29 November 2026, owner passphrase login and invite-join started linking a
hashed identity and `guild` room membership when `GUILD_STORE=postgres` (a
no-op otherwise). That does not change this topology. The verification
register for durable rooms, storage, scanning, and remaining gaps is
[`INFRA-MILESTONE.md`](INFRA-MILESTONE.md).

The Fly image, `fly.toml`, `Dockerfile.fly`, and `fly/` helper files are
on `main`. This page describes that setup; it does not duplicate those files.

## Architecture

One Fly.io app, `collaborate-asciidoc`, in `iad`, serves the public product:

- **One machine:** `shared-cpu-1x` with 256 MB RAM. Do not add machines.
- **One volume:** 1 GB, mounted at `/data`. Agent terminal data (`log.jsonl`,
  `server.key`) and the session-revocation file (`/data/guild/sessions.json`)
  stay there. Rooms, messages and the secret vault live in an external free
  **Supabase Postgres** (`GUILD_STORE=postgres`).
- **One image** (`Dockerfile.fly`) runs three processes, all as the
  unprivileged `node` user (the entrypoint only chowns `/data` as root, then
  drops privileges):
  - the Next.js Dev Guild app on `127.0.0.1:3000`
  - `agentterm` on `127.0.0.1:8787`
  - a tiny Go reverse proxy on `0.0.0.0:8080` (Fly's `http_service` port)
- **Auto-stop:** `auto_stop_machines = 'stop'`, `auto_start_machines = true`,
  `min_machines_running = 0`. The machine stops after a few idle minutes and
  starts again on the next request. Opening the public URL starts it.

```
Internet
   │
   ▼
https://collaborate-asciidoc.fly.dev   (Fly shared IPv4, existing IPv6)
   │
   ▼
proxy :8080
   ├─ /                     → Dev Guild (Next.js)
   ├─ /api/health           → Dev Guild
   ├─ /terminal             → agentterm UI
   └─ /api/info, /api/state, /api/log, /api/verify,
      /api/stream, /api/clock-in, /api/entries
                            → agentterm (existing clients keep these paths)
```

The proxy redirects plain-HTTP requests to https (Fly's `force_https` does
this at the edge too) and adds HSTS, `X-Content-Type-Options`,
`X-Frame-Options`, `Referrer-Policy` and `Permissions-Policy` to every
response. The Next.js app adds its Content-Security-Policy
(`web/dev-guild/next.config.mjs`).

agentterm reads (`/terminal`, `/api/info`, `/api/state`, `/api/log`,
`/api/verify`, `/api/stream`) require `AGENTTERM_READ_TOKEN`
(`?token=` or `Authorization: Bearer`). Open the UI as
`/terminal/?token=<read token>`. Clock-in and entries still need a GitHub token.

Postgres and ClamAV are not started on this machine. 256 MB is too small
for them; Postgres is the external Supabase project. Uploads stay fail-closed.

## Public URLs

| URL | What it is |
|---|---|
| https://collaborate-asciidoc.fly.dev/ | Dev Guild web app (owner token / invite codes) |
| https://collaborate-asciidoc.fly.dev/api/health | Liveness (`ok`, store kind, db status, uploads status) |
| https://collaborate-asciidoc.fly.dev/terminal/?token=… | Shared agent terminal UI (read token required) |
| https://deontewattsv1.github.io/Collaborate.asciidoc/ | Static iPhone-style tour (`site/index.html`) on GitHub Pages |

The earlier Vercel Hobby demo at `dev-guild-demo.vercel.app` is not the
current host. Treat its status as unverified unless someone confirms it is
still running. Do not present it as the live app.

## Store, storage, AI, and auth

- **Room store:** `GUILD_STORE=postgres` with `DATABASE_URL` pointing at a
  free Supabase project (session pooler, port 5432). `/api/health` reports
  `store: postgres, db: ok`. The in-memory + `/tmp` adapter remains the
  default for local development and the public demo.
- **Secret vault:** on. `SECRETS_MASTER_KEY` is a Fly secret (the owner keeps
  a copy in a password manager; losing it loses every stored secret).
  Provider verification (`SECRETS_VERIFY`) and sync (`SECRETS_SYNC_APPLY`)
  stay **off**. See [`SECRETS.md`](SECRETS.md).
- **Attachments:** a private Cloudflare R2 bucket, `collaborate-staging`,
  over the S3 API. Uploads are disabled (fail closed) until a ClamAV
  scanner host exists. clamd needs about 1–1.5 GB of RAM, which this
  machine does not have.
- **Models:** a free-tier Google Gemini key (`GOOGLE_GENERATIVE_AI_API_KEY`).
  Optional Groq, OpenRouter `:free`, Hugging Face, and Ollama keys are
  documented in [`.env.example`](../web/dev-guild/.env.example). Bring-your-own-key
  (BYOK) for members is planned, not shipped.
- **Auth:** the owner signs in with a six-digit PIN. Only a salted scrypt hash
  (`GUILD_PIN_HASH`, peppered with `GUILD_OWNER_TOKEN`) is stored; five wrong
  tries lock a client out and the lock doubles with every further miss (a
  global limit also stops address rotation). Guests join with owner-signed
  invite codes. There is no email/password, passphrase or GitHub sign-in;
  `GUILD_OWNER_TOKEN` is the server-side key that seals sessions and signs invite
  codes (scripts may still send it as a bearer token). Owner sessions expire after 14 days and invite sessions after
  30 days on the server; logout revokes the session, `POST /api/logout
  {"everywhere": true}` revokes all of them, and changing
  `GUILD_SESSION_EPOCH` revokes all sessions and rotates the invite code.
  Failed sign-ins are throttled (5 per 15 minutes per client, 50 globally).
  Keycloak / OIDC is planned, not running.

## Cost (approximate)

Figures use [Fly's public pricing](https://docs.fly.io/about/pricing) for
`iad`. There is no true $0 path while the existing 1 GB volume exists.

| Item | Typical monthly cost |
|---|---|
| 1 GB volume | $0.15, whether the machine is up or down |
| Stopped machine rootfs (~0.57 GB) | about $0.09, only while stopped |
| Compute (`shared-cpu-1x` 256 MB) | $2.19 if it ran all month; billed per second only while started |
| Light personal use (auto-stop) | about **$0.20–$0.40** total, mostly the volume |
| Shared IPv4 and IPv6 | free |
| Dedicated IPv4 | $2; **do not create one** |

Supabase's free plan costs nothing. Do not create machines, volumes,
dedicated IPv4 addresses, Fly managed Postgres, or Upstash. Stay on `shared-cpu-1x`. Raise this same machine to
512 MB only if it OOMs; do not add a second machine.

## Deploy and rollback

Never omit `--ha=false --update-only`. `fly deploy` otherwise tries to
create a spare machine (and a second volume).

```sh
# From a checkout of main:
flyctl deploy --ha=false --update-only --yes -a collaborate-asciidoc
```

Roll back to an earlier combined image (list them with
`flyctl releases --image -a collaborate-asciidoc`):

```sh
flyctl deploy --ha=false --update-only --yes -a collaborate-asciidoc \
  --image registry.fly.io/collaborate-asciidoc:deployment-<id>
```

Images built before the non-root change run as root and do not need the
`/data` chown; rolling back to them is safe.

Last resort, the original agentterm-only image and port 8787 (keep a copy
of that older `fly.toml`):

```sh
flyctl deploy --ha=false --update-only --yes -a collaborate-asciidoc \
  --image registry.fly.io/collaborate-asciidoc:deployment-0dc8abd9ae14e01433e514ae385cba16 \
  --config path/to/agentterm-only-fly.toml
```


## Secrets (names only)

Set on the Fly app; never commit values. The browser never receives them.

| Name | Purpose |
|---|---|
| `GUILD_OWNER_TOKEN` | Server-side key that seals sessions and signs invite codes. Required; nobody types it |
| `GUILD_PIN_HASH` | Owner PIN as `scrypt1:<salt>:<hash>`; create with `scripts/hash-pin.mjs`. Nobody can sign in until it is set. Changing `GUILD_OWNER_TOKEN` needs a fresh hash |
| `GUILD_SESSION_EPOCH` | Optional; change it to revoke every session and rotate the invite code (default `1`) |
| `AGENTTERM_READ_TOKEN` | Required to read the agent terminal (`/terminal`, `/api/state`, …) |
| `GOOGLE_GENERATIVE_AI_API_KEY` | Free Gemini key (also accepted as `GEMINI_API_KEY` on the host) |
| `R2_ENDPOINT`, `R2_BUCKET`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` | Private R2 bucket (`collaborate-staging`) |
| `GUILD_STORE`, `DATABASE_URL` | `postgres` + the Supabase session-pooler connection string; **set** |
| `NODE_EXTRA_CA_CERTS` | Extra CA bundle path for the Postgres TLS connection; **set** |
| `CLAMD_HOST` / `CLAMSCAN_PATH` | Scanner; **not set** today, so uploads stay disabled |
| `SECRETS_MASTER_KEY` | Secret vault master key; **set**, so the vault is on. Verify and sync stay off. See [`SECRETS.md`](SECRETS.md) |

Full variable names for local development are in
[`web/dev-guild/.env.example`](../web/dev-guild/.env.example).

## Roadmap and unused platforms

These are optional, legacy, or planned. They are not how the live app runs.

| Item | Status |
|---|---|
| Oracle Cloud 1 GB Always Free VM | Exists but unused. SSH key access for this project's box was never completed |
| Oracle Ampere A1 (2–4 OCPU) | Unavailable (out of capacity). Pay-as-you-go was declined (card hold) |
| Vercel Hobby (`dev-guild-demo.vercel.app`) | Former public demo path; not the current host |
| Cloudflare Pages / Cloudflare Tunnel | Not deployed. R2 is the only Cloudflare service in use |
| Dokploy, Coolify | Not installed |
| Keycloak / OIDC | Planned; auth is the owner token, optional GitHub sign-in, and invite codes |
| Valkey | Not in use |
| ClamAV / clamd | Required for uploads; not hosted yet |
| Uptime Kuma | Not in use |
| Native iOS app | Reference source only, not compiled. Scope is the Liquid Glass-style chat UI in `native/ios`. The free mobile path is the PWA (Add to Home Screen) |
| Hosted Postgres | **In use:** free Supabase project (not Fly managed Postgres) |
| Amazon S3 / `infra/private-bucket.yaml` | Optional reference CloudFormation only; **not deployed**. Live attachments use private R2. Do not provision a stack from this repository |

GitHub Codespaces (with a $0 spending limit) remains a valid optional
sandbox for iPhone or SSH work. See [`IPHONE-SANDBOX.md`](IPHONE-SANDBOX.md).
