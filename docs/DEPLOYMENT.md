# Current deployment

This is the hosted setup as of 29 November 2026. It is the source of truth
for where Collaborate runs today. Optional and unused platforms are listed
at the end so older docs are not mistaken for the live path.

The Dev Guild Next.js web app is deployed on **Vercel Hobby**
(`web/dev-guild`, project `collaborate-asciidoc`). The agent terminal and
anything that needs the `/data` volume stay on the existing **Fly.io** app
`collaborate-asciidoc`. The Fly machine still also serves the web app; do
not add machines, volumes, or paid Vercel features. The Vercel project
root is `web/dev-guild`; see `web/dev-guild/vercel.json`. Fly files
(`fly.toml`, `Dockerfile.fly`, `fly/`) are unchanged.

## Architecture

Two free hosts share the same Supabase database and owner token:

- **Vercel Hobby** (`collaborate-asciidoc`, `*.vercel.app`) serves the Next.js
  Dev Guild web app and its API. Env vars are set on the Vercel project
  (production and preview). `DATABASE_URL` uses the Supabase **transaction
  pooler** (port 6543), which is the serverless-safe option. Postgres TLS
  uses Node's default CA store plus the public bundle at
  `web/dev-guild/certs/supabase-ca.crt` (`lib/pgOptions.js`). Session
  revocations on Vercel are stored under `/tmp` and are not shared across
  isolates or with Fly; use `GUILD_SESSION_EPOCH` to revoke every session
  on both hosts. The agent terminal cannot run here (no `/data` volume, no
  long-running process). `vercel.json` rewrites `/terminal` and the
  agentterm API paths through to the Fly app so those URLs still work on
  the Vercel origin.
- **Fly.io** (`collaborate-asciidoc`, region `iad`) remains the host for
  `agentterm` and the `/data` volume. It also still serves the same Next.js
  web app. Stay on this existing machine:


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
   ├─ https://collaborate-asciidoc.vercel.app     (Vercel Hobby, web + API)
   │     ├─ / , /api/health, /api/guild, /api/rooms, …
   │     │     → Dev Guild (Next.js serverless)
   │     └─ /terminal and agentterm API paths
   │           → rewritten to the Fly app below
   │
   └─ https://collaborate-asciidoc.fly.dev        (Fly shared IPv4, existing IPv6)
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
| https://collaborate-asciidoc.vercel.app/ | Dev Guild web app on Vercel Hobby (owner token / invite codes) |
| https://collaborate-asciidoc.vercel.app/api/health | Liveness (`ok`, store kind, db status, uploads status) |
| https://collaborate-asciidoc.fly.dev/ | Same web app on the existing Fly machine |
| https://collaborate-asciidoc.fly.dev/api/health | Fly liveness |
| https://collaborate-asciidoc.fly.dev/terminal/?token=… | Shared agent terminal UI (read token required) |
| https://deontewattsv1.github.io/Collaborate.asciidoc/ | Static iPhone-style tour (`site/index.html`) on GitHub Pages |

The earlier demo at `dev-guild-demo.vercel.app` is not this project. Do not
present it as the live app.

## Store, storage, AI, and auth

- **Room store:** `GUILD_STORE=postgres` with `DATABASE_URL` pointing at a
  free Supabase project. Fly uses the session pooler (port 5432). Vercel
  uses the transaction pooler (port 6543). `/api/health` reports
  `store: postgres, db: ok`. The in-memory + `/tmp` adapter remains the
  default for local development and the public demo.
- **Secret vault:** on. `SECRETS_MASTER_KEY` is set on both Fly and Vercel
  (the owner keeps a copy in a password manager; losing it loses every
  stored secret). Provider verification (`SECRETS_VERIFY`) and sync
  (`SECRETS_SYNC_APPLY`) stay **off**. See [`SECRETS.md`](SECRETS.md).
- **Attachments:** a private Cloudflare R2 bucket, `collaborate-staging`,
  over the S3 API. Uploads are disabled (fail closed) until a ClamAV
  scanner host exists. clamd needs about 1–1.5 GB of RAM, which this
  machine does not have.
- **Models:** a free-tier Google Gemini key (`GOOGLE_GENERATIVE_AI_API_KEY`).
  Optional Groq, OpenRouter `:free`, Hugging Face, and Ollama keys are
  documented in [`.env.example`](../web/dev-guild/.env.example). Bring-your-own-key
  (BYOK) for members is planned, not shipped.
- **Auth:** a shared owner passphrase (`GUILD_OWNER_TOKEN`) and owner-signed
  invite codes. Owner sessions expire after 14 days and invite sessions after
  30 days on the server; logout revokes the session, `POST /api/logout
  {"everywhere": true}` revokes all of them, and changing
  `GUILD_SESSION_EPOCH` revokes all sessions and rotates the invite code.
  Failed sign-ins are throttled (5 per 15 minutes per client, 50 globally).
  Keycloak / OIDC is planned, not running.

## Cost (approximate)

Figures use [Fly's public pricing](https://docs.fly.io/about/pricing) for
`iad` and [Vercel Hobby](https://vercel.com/docs/plans/hobby). Hobby is
free for non-commercial use; do not upgrade, start a trial, or turn on
paid add-ons. There is no true $0 path while the existing Fly 1 GB volume
exists.

| Item | Typical monthly cost |
|---|---|
| Vercel Hobby (web app) | $0 on the free plan, within Hobby limits |
| Fly 1 GB volume | $0.15, whether the machine is up or down |
| Fly stopped machine rootfs (~0.57 GB) | about $0.09, only while stopped |
| Fly compute (`shared-cpu-1x` 256 MB) | $2.19 if it ran all month; billed per second only while started |
| Light personal use (auto-stop) | about **$0.20–$0.40** total, mostly the Fly volume |
| Shared IPv4 and IPv6 | free |
| Dedicated IPv4 | $2; **do not create one** |

Supabase's free plan costs nothing. Do not create machines, volumes,
dedicated IPv4 addresses, Fly managed Postgres, or Upstash. Stay on
`shared-cpu-1x`. Raise this same machine to 512 MB only if it OOMs; do
not add a second machine. Do not move off Vercel Hobby.

## Deploy and rollback

### Vercel (web app)

The project root is `web/dev-guild`. Deploy with the Vercel CLI from that
directory (`VERCEL_TOKEN` in the environment; do not put the token on the
command line). Stay on the Hobby plan:

```sh
cd web/dev-guild
npx vercel --prod --yes
```

Env vars (names only; set in the Vercel project, never commit values) are
the same as the table below, except `DATABASE_URL` should be the
transaction pooler (port 6543) and `NODE_EXTRA_CA_CERTS` is optional
because `lib/pgOptions.js` already loads `certs/supabase-ca.crt`.
`AGENTTERM_READ_TOKEN` is only required on Fly.

### Fly (terminal + existing web process)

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

Set on the Fly app and, for the web app, on the Vercel project; never
commit values. The browser never receives them.

| Name | Purpose |
|---|---|
| `GUILD_OWNER_TOKEN` | Owner passphrase and invite signing |
| `GUILD_SESSION_EPOCH` | Optional; change it to revoke every session and rotate the invite code (default `1`) |
| `AGENTTERM_READ_TOKEN` | Required to read the agent terminal (`/terminal`, `/api/state`, …) |
| `GOOGLE_GENERATIVE_AI_API_KEY` | Free Gemini key (also accepted as `GEMINI_API_KEY` on the host) |
| `R2_ENDPOINT`, `R2_BUCKET`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` | Private R2 bucket (`collaborate-staging`) |
| `GUILD_STORE`, `DATABASE_URL` | `postgres` + the Supabase pooler URI. Fly: session pooler (5432). Vercel: transaction pooler (6543). **set** |
| `NODE_EXTRA_CA_CERTS` | Extra CA bundle path for Postgres TLS. **set** on Fly (`/data/certs/supabase-ca.crt`). Optional on Vercel; the app also loads `web/dev-guild/certs/supabase-ca.crt` |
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
| Vercel Hobby (`dev-guild-demo.vercel.app`) | Former public demo path; superseded by `collaborate-asciidoc.vercel.app` |
| Cloudflare Pages / Cloudflare Tunnel | Not deployed. R2 is the only Cloudflare service in use |
| Dokploy, Coolify | Not installed |
| Keycloak / OIDC | Planned; auth is still the owner token and invite codes |
| Valkey | Not in use |
| ClamAV / clamd | Required for uploads; not hosted yet |
| Uptime Kuma | Not in use |
| Native iOS app | Reference source only, not compiled. Scope is the Liquid Glass-style chat UI in `native/ios`. The free mobile path is the PWA (Add to Home Screen) |
| Hosted Postgres | **In use:** free Supabase project (not Fly managed Postgres) |

GitHub Codespaces (with a $0 spending limit) remains a valid optional
sandbox for iPhone or SSH work. See [`IPHONE-SANDBOX.md`](IPHONE-SANDBOX.md).
