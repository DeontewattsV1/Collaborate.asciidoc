# Vercel Hobby deployment (web app)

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
| `GUILD_OWNER_TOKEN` | Owner passphrase and invite signing. Still required; GitHub sign-in mints the same owner session |
| `GITHUB_OAUTH_CLIENT_ID` | GitHub OAuth App client ID. Sign-in stays off until this, the client secret, and the allowlist are all set |
| `GITHUB_OAUTH_CLIENT_SECRET` | GitHub OAuth App client secret |
| `GUILD_GITHUB_ALLOWED_USERS` | Comma-separated GitHub usernames allowed to sign in as owner (case-insensitive). Empty denies everyone and hides the button |
| `GOOGLE_GENERATIVE_AI_API_KEY` | Free Gemini key |
| `R2_ENDPOINT`, `R2_BUCKET`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` | Private bucket `collaborate-staging`. Uploads stay fail-closed |
| `NODE_EXTRA_CA_CERTS` | Optional on Vercel; the app already loads the bundled CA |
| `AGENTTERM_READ_TOKEN` | Only required on Fly |

`SECRETS_VERIFY` and `SECRETS_SYNC_APPLY` stay unset (off).

## GitHub sign-in

Owner sign-in can use a free GitHub OAuth App instead of typing the
passphrase. The passphrase remains as a fallback. Create the app at
https://github.com/settings/developers (no paid plan). Set the homepage
URL to the host people will use, and the Authorization callback URL to
that host plus `/api/auth/github/callback`:

- `https://collaborate-asciidoc.vercel.app/api/auth/github/callback`
- `https://collaborate-asciidoc.fly.dev/api/auth/github/callback` (a second
  OAuth App, or a second callback URL if the GitHub app settings allow it)
- `http://localhost:3000/api/auth/github/callback` for local `next dev`

Then set `GITHUB_OAUTH_CLIENT_ID`, `GITHUB_OAUTH_CLIENT_SECRET`, and
`GUILD_GITHUB_ALLOWED_USERS` (for example `DeontewattsV1`) on the host.
The app requests the `read:user` scope, checks the login against the
allowlist, and creates the same owner session as the passphrase. The
GitHub access token is not stored. Until all three variables are set,
`GET /api/auth/github` returns 404 and the button stays hidden.
`GET /api/auth/methods` reports whether GitHub and passphrase sign-in
are available.
