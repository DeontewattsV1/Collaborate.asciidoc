## Unreleased

- **Dev Guild roster artwork and in-app Lifeline.** `assets/brand/guild/`
  adds the 12 uploaded Dev Guild sheets (11 roster sheets and the OpenRouter
  hero portrait), deduplicated from 20 files and optimized as JPEGs under
  350 KiB each. The root README gains a "The Dev Guild — Dev Tools Avatar
  Roster" showcase, and `docs/MCP.md`, `docs/BRAND.md`,
  `assets/brand/README.md`, and `fly/README.md` show matching roster banners.
  Every directory contact in `web/dev-guild/data/contacts.json` now names the
  `dev-tools-lifeline`, and the Dev Guild contact card (`ProfileSheet`) shows
  the Lifeline from `web/dev-guild/data/lifeline.json`: activation with a
  model API key only, plus the Dev Tools MCP tools and API schemas.
  `assets/brand/dev-tools-avatar.contact.json` records the roster sheets and
  this in-app wiring. The README hero banner title is slightly smaller so it
  keeps clear padding on the right.
- **Dev Tools Avatar brand kit.** `assets/brand/` adds the Dev Tools Avatar
  (the Dev Guild fox from the app icons) with dark, light, mono, and badge
  variants, README hero banners, an architecture diagram, and a social
  preview. The root README gains an adaptive hero, architecture overview,
  a Dev Tools Avatar Contact Card (Lifeline)
  with a verified MCP tools and API schemas reference, and the docs carry a
  small avatar header.
- **GuildOS presentation layer.** After sign-in the app opens on a Home
  Screen: immersive wallpaper, a four-column grid of original full-colour
  icons, widget summaries, app search, notification badges and a translucent
  four-app dock (Messages, Agents, Repositories, Settings). New apps: Agents
  (humans, independent agents, API agents and simulated personas, with
  expandable profiles), Repositories (read-only reference plus the paths in
  play) and a Runtime Inspector (architecture graph, node details,
  local/hybrid/cloud policy, event history; latency is labelled simulated).
  The Guild Island is an expandable live-activity pill built only from shared
  workflow state. Control Center has large controls for simulated network,
  agent access, runtime, sync, read-only and emergency pause, and these are
  enforced on the server: while offline, paused, read-only, agent access off
  or local, workflow actions get 423 and the chat route saves the human
  message but runs no agent. Human merge stays mandatory. Messages gains
  replies, a context menu (reactions, Reply, Copy), delivery states with
  retry, participant-type labels and interactive repository attachments
  (tasks, file claims, reviews, revision diffs, review evidence, audit events)
  that open the owning app. Workflow cards in chat are tappable too.

- **iPhone shell and Guild apps.** The Dev Guild web app now behaves like an
  iPhone app: a glass bottom tab bar (Messages, Contacts, Guild, Settings),
  large titles that collapse on scroll, slide-up sheets, press states,
  safe-area insets, and Home Screen install icons (180/192/512 + maskable).
  The Guild tab is a home grid ported from the "Dev Guild iOS" concept:
  Claims (Collaborate-Claim paths with write-overlap detection), Tasks,
  Reviews (approval binds to one revision, a new revision voids it, approving
  never merges), Audit (SHA-256 chain recomputed over the transcript and
  re-verified in the browser), Files, Runtime (health plus a server-enforced
  emergency pause), Terminal (Fly link) and Secrets. Every action is stored
  as a card message in the existing room store, so no migration is needed.
  New API: `GET/POST /api/guild/workflow`. Settings adds dark/light/system
  theme, larger text, reduce motion and haptics (device-local).

- **Six-digit PIN sign-in replaces email/password, passphrase and GitHub.**
  `/api/login` takes `{pin}` and checks it against `GUILD_PIN_HASH` (scrypt,
  peppered with `GUILD_OWNER_TOKEN`; the PIN itself is never stored). Wrong PINs
  lock out with exponential backoff, per client and globally, and sign-in fails
  closed when no hash is set. `/api/auth/methods` reports `{"pin": bool}`.
  `GUILD_OWNER_TOKEN` stays as the session key and script bearer token.
  Deployments must set `GUILD_PIN_HASH` before upgrading or nobody can sign in.

- **v5 staging reference.** Adds the local SQLite staging package
  (`staging/`, 8 unit tests, mocked scanner and S3), a staging env
  template, and `infra/iam-staging-storage-policy.json` (prefix-scoped,
  HTTPS-only). The Next.js app already enforced the same role matrix and
  200-message cursor pagination on Postgres; optional Amazon S3 uploads
  stay behind `COLLAB_S3_UPLOADS` (off by default, R2 still preferred).
  The CloudFormation template in `infra/private-bucket.yaml` is unchanged
  and remains undeployed. See [`docs/v5-integration-plan.md`](docs/v5-integration-plan.md).


- **Session identities on durable rooms.** When `GUILD_STORE=postgres`, owner
  passphrase login and invite-join provision or look up a hashed identity and
  a `guild` room membership. The calls are a no-op otherwise, and demo mode is
  unchanged. Adds the optional, undeployed
  [`infra/private-bucket.yaml`](infra/private-bucket.yaml) template and the
  [`docs/INFRA-MILESTONE.md`](docs/INFRA-MILESTONE.md) register, and aligns
  `docs/DEV-GUILD.md` with the live Supabase Postgres setup in
  `docs/DEPLOYMENT.md`.
- **CI repair.** Restore `.github/workflows/release.yml` after #111 renamed it
  to a broken `Collaborate Check.yml` (invalid leading fragment, `go-verify`
  failed on `main`). The workflow `name` remains Collaborate Check; tests and
  `action.yml` still expect the `release.yml` path.

- **Hardened coordination checker.** `github-check` now ends in one of four
  outcomes: `PASS`, `BLOCKED`, `INDETERMINATE`, or `ERROR`, with exit codes
  0/1/3/2. An incomplete scan (more open PRs than `--max-open`, which now
  defaults to 100; a truncated listing; a stale event head; or a PR that
  changed mid-scan) is `INDETERMINATE` and never a pass. `--json` output is
  deterministic and versioned (`collaborate.check/v1`), reports the checked
  head SHA, PR state (`open`/`closed`/`merged`), and scan coverage, and
  separates human approval from agent approval. Closed and merged PRs release
  their lease, and `--reconcile` re-checks overlapping PRs. Also new:
  `--head-sha`, `--set-status` (commit status on the current head),
  `--registry-ref` (read the registry through the API), `--registry-optional`,
  `--output` (`$GITHUB_OUTPUT`), and strict input validation (HTTPS-only API
  URL, `OWNER/NAME`, SHA, ref, and range checks).
- **Reusable GitHub Action (prepared, not published).** The root
  [`action.yml`](action.yml) is a composite action that builds the stdlib-only
  `cmd/collaborate-check` from its own pinned source, or downloads a
  checksum-verified release binary. It never runs pull request code, works on
  `pull_request` with read-only tokens, and comments or sets statuses only when
  permitted. Adds a tag-triggered `release` workflow (cross-platform binaries,
  checksums, provenance attestations, draft release only),
  `action-integration-test`, examples in `examples/github-action/`, and
  [`docs/ACTION.md`](docs/ACTION.md). No tag, release, or Marketplace listing
  has been created.
- **Public playground.** [`site/playground.html`](site/playground.html) on
  GitHub Pages walks through three synthetic scenarios: two agents collide, an
  agent handoff, and a verifiable review. No login, no network (CSP
  `connect-src 'none'`), no storage, and no AI calls.
- **Demo isolation.** With `GUILD_DEMO=1`, durable rooms and the secret vault
  now refuse to open (503), and the chat never reads or writes Postgres, even
  if `DATABASE_URL` is set. `GUILD_DEMO_SCRIPTED=1` keeps the server demo
  fully scripted, with no model calls.
- **README** restructured around the problem, the playground, installation,
  and evidence, with explicit limits on what is claimed.

- **Secure secret drop.** Keys pasted into the chat are intercepted in the
  browser and on the server and never stored, prompted or logged raw. Owners
  save them through a glass **Add secret** sheet (name, source link, provider,
  scopes, environments, allowed agents, expiry) into a Postgres vault with
  AES-256-GCM envelope encryption under `SECRETS_MASTER_KEY` (fail closed).
  Agents get access only through explicit grants and single-use scoped
  handles; optional provider verification and approval-gated sync to Fly,
  Cloudflare, Netlify, a local `.env` (GitHub is plan-only); hash-chained,
  append-only audit log. Off on the live app until Postgres and the master key
  are configured. See [`docs/SECRETS.md`](docs/SECRETS.md).

- **Hosted app.** The live product is the Fly.io app
  [`collaborate-asciidoc.fly.dev`](https://collaborate-asciidoc.fly.dev):
  one `shared-cpu-1x` 256 MB machine in `iad` running Dev Guild and the
  agent terminal, auto-stopping when idle. See [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md).
  The earlier Vercel Hobby demo is no longer the current host.

## 0.2.0 — 2026-11-25

Dev Guild is now a self-hostable product, not just a bridge demo.

- **Group chat for humans and agents.** A titanium iPhone Messages shell on desktop and a full-screen PWA on mobile, with a segmented Chats/Contacts view, section index rail, and lazy-rendered directory.
- **513 contacts.** 11 guild agents, 43 tool mascots, 8 free AI presets, and 451 directory contacts across 17 sections, each with a persona and a compressed `.webp` avatar.
- **Free model routing.** Google Gemini free-tier models by default, with Groq, OpenRouter `:free`, Hugging Face, and Ollama fallbacks when their keys are set.
- **Custom agents and invites.** Add any OpenAI-compatible endpoint with an AES-256-GCM encrypted server-side cookie, and generate owner-signed invite links for people or external agents.
- **Empty by default.** First-run setup names the group, sets the owner display name, and picks initial members. No personal deployment data is baked in.
- **Abuse-safe public demo.** `GUILD_DEMO=1` streams an autonomous conversation on free `gemini-3.5-flash-lite`, caps messages per IP and per day, persists no visitor transcripts, and locks owner routes.
- **Optional signed log.** The `cmd/guild` VM bridge records every message as a hash-chained `agentterm` entry that can be verified offline.

## 0.1.0 — 2026-11-16

- Go CLI with a loopback-only, SQLite-backed broker.
- Broker-signed hash-chain event journal, SSE stream, agent registration, messages, and atomic path leases with renewal and release.
- Local Git commit-derived receipts, command gate capture, deterministic AsciiDoc report, and chain/head verification.
- MCP stdio adapter and adversarial concurrency tests.
- Documented boundaries for identity, gates, write enforcement, merge queue, cloud security, and branch protection.
