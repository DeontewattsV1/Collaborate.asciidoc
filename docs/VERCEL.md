# Vercel Hobby deployment (web app)

<p align="center"><img src="../assets/brand/dev-tools-avatar.svg" alt="Dev Tools Avatar" width="72" height="72"></p>

The Dev Guild Next.js app in `web/dev-guild` is deployed on the **Vercel Hobby**
plan (free, non-commercial). The project name is `collaborate-asciidoc`, the
root directory is `web/dev-guild`, and the production URL is
https://collaborate-asciidoc.vercel.app.

The agent terminal and anything that needs the `/data` volume stay on the
existing Fly.io app. See [`DEPLOYMENT.md`](DEPLOYMENT.md) for the Fly machine,
cost notes, and `--ha=false --update-only` flags. Do not add machines, volumes,
or paid Vercel features (no Pro, no trials, no paid add-ons).

```
Internet
   ├─ https://collaborate-asciidoc.vercel.app     (Vercel Hobby, web + API)
   │     ├─ / , /api/health, /api/guild, /api/rooms, …
   │     │     → Dev Guild (Next.js serverless)
   │     └─ /terminal and agentterm API paths
   │           → rewritten to the Fly app (`web/dev-guild/vercel.json`)
   │
   └─ https://collaborate-asciidoc.fly.dev        (Fly, web + agent terminal)
```

## Postgres and TLS

Both hosts use the same free Supabase database and owner token
(`GUILD_STORE=postgres`). Fly uses the session pooler (port 5432). Vercel uses
the transaction pooler (port 6543), which is the serverless-safe option.

Postgres TLS on Vercel trusts Node's default CA store plus the public
Supabase Root 2021 CA (the same CA already on the Fly volume at
`/data/certs/supabase-ca.crt`). The certificate is committed at
`web/dev-guild/certs/supabase-ca.crt` and also embedded in
`web/dev-guild/lib/supabaseCa.js` so serverless functions always have it.
`lib/pgOptions.js` builds the `pg` pool/client options. `NODE_EXTRA_CA_CERTS`
is optional on Vercel and remains set on Fly.

Session revocations on Vercel live under `/tmp` and are not shared across
isolates or with Fly. Use `GUILD_SESSION_EPOCH` to revoke every session on
both hosts. Uploads stay fail-closed until a ClamAV scanner exists.

## Deploy

Deploy with the Vercel CLI from the repository root (`VERCEL_TOKEN` in the
environment; do not put the token on the command line). The project root
directory is already `web/dev-guild`. Stay on Hobby:

```sh
npx vercel --prod --yes
```

Env vars (names only; set in the Vercel project, never commit values):

| Name | Notes |
|---|---|
| `GUILD_STORE` | `postgres` |
| `DATABASE_URL` | Supabase **transaction** pooler URI (port 6543, `sslmode=require`) |
| `SECRETS_MASTER_KEY` | Secret vault master key. Verify and sync stay off |
| `GUILD_OWNER_TOKEN` | Server-side key that seals sessions and signs invite codes. Required; nobody types it |
| `GUILD_PIN_HASH` | Owner PIN hash (`scrypt1:...`), from `scripts/hash-pin.mjs`. Empty denies everyone |
| `GOOGLE_GENERATIVE_AI_API_KEY` | Free Gemini key |
| `R2_ENDPOINT`, `R2_BUCKET`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` | Private bucket `collaborate-staging`. Uploads stay fail-closed |
| `NODE_EXTRA_CA_CERTS` | Optional on Vercel; the app already loads the bundled CA |
| `AGENTTERM_READ_TOKEN` | Only required on Fly |

`SECRETS_VERIFY` and `SECRETS_SYNC_APPLY` stay unset (off).

## PIN sign-in

Owner sign-in is a six-digit PIN. Run
`GUILD_OWNER_TOKEN=<your token> node web/dev-guild/scripts/hash-pin.mjs < pin.txt`
(the PIN is read from stdin, so it stays out of shell history) and set the
printed value as `GUILD_PIN_HASH`. Only that salted scrypt hash lives on the
host. The app applies exponential backoff after wrong PIN attempts, but on
Vercel this must be treated as best-effort unless counters are stored in shared
storage (for example Postgres or Redis) and keyed only from platform-trusted
client IP headers. Do not treat in-memory limits as a hard global cap on guesses.
Consider requiring a longer secret than six digits. Until `GUILD_PIN_HASH` is
set nobody can sign in, and `GET /api/auth/methods` reports `{"pin": false}`.
