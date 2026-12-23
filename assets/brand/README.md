<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="dev-tools-avatar-badge.svg">
    <source media="(prefers-color-scheme: light)" srcset="dev-tools-avatar-badge-light.svg">
    <img src="dev-tools-avatar-badge.svg" alt="Ping-Pong.pro · Dev Tools Avatar · Dev Guild" width="330">
  </picture>
</p>

# Brand kit: Ping-Pong (`ping-pong.pro`) & Dev Tools Avatar

<p align="center"><img src="mark.svg" width="56" alt="Ping-Pong mark">&nbsp;&nbsp;&nbsp;<img src="dev-tools-avatar.svg" width="56" alt="Dev Tools Avatar: the Dev Guild fox"></p>

The wider brand system (names, voice, palette, type, guild houses) is in [`docs/BRAND.md`](../../docs/BRAND.md). This folder holds both the **Ping-Pong** (`ping-pong.pro`) product identity (by **GoodShyt Group Inc.**) and the retained **Dev Guild** community mascot and 12-sheet character roster.

## Assets

### Ping-Pong product identity

| File | Size | Use |
|---|---|---|
| [`mark.svg`](mark.svg) | 32 × 32 (scales) | Primary rally mark: two opposing chat bubbles exchanging a handoff dot (`currentColor`) |
| [`mark-tiny.svg`](mark-tiny.svg) | 32 × 32 | Simplified tailless mark for 16–24 px favicons and compact chrome |
| [`mark-animated.svg`](mark-animated.svg) | 32 × 32 | Animated rally loop (3.2 s, light/dark adaptive, static under `prefers-reduced-motion`) |
| [`favicon.svg`](favicon.svg) | 32 × 32 | Rounded `#090E20` badge with white bubbles and `#61DBF5` handoff dot |
| [`wordmark.svg`](wordmark.svg) / `.source.svg` | measured viewBox | `Ping-Pong.pro` wordmark (also copied to `web/dev-guild/public/brand/`) |
| [`lockup-horizontal.svg`](lockup-horizontal.svg) / `.source.svg` | measured viewBox | Horizontal mark + `Ping-Pong.pro` lockup |
| [`lockup-stacked.svg`](lockup-stacked.svg) / `.source.svg` | measured viewBox | Stacked centered mark + `Ping-Pong.pro` lockup |
| [`opengraph-image.svg`](opengraph-image.svg) | 1200 × 630 | Landscape Open Graph source art; rendered to [`social-preview.png`](social-preview.png) and `web/dev-guild/app/opengraph-image.png` |
| [`opengraph-image-square.svg`](opengraph-image-square.svg) | 1200 × 1200 | Square social variant preserving center crop |
| [`opengraph-image.alt.txt`](opengraph-image.alt.txt) | Text | Companion alt text for the Open Graph card |
| [`social-preview.png`](social-preview.png) | 1200 × 630 | Rendered Open Graph / social sharing PNG (regenerate via `scripts/render_brand_assets.py`; do not hand-edit) |

Derived app icons live in `web/dev-guild/public/` (`favicon.svg`, `favicon.ico`, `apple-touch-icon.png`, `icons/icon-180.png`, `icons/icon-192.png`, `icons/icon-512.png`, `icons/maskable-512.png`) and `site/` (`favicon.svg`, `favicon.ico`, `apple-touch-icon.png`). Regenerate all SVGs, PNGs, and ICOs deterministically with:

```bash
python3 scripts/render_brand_assets.py
```

### Dev Guild community & Dev Tools Avatar

| File | Size | Use |
|---|---|---|
| [`dev-tools-avatar.svg`](dev-tools-avatar.svg) | 512 × 512 (scales) | Canonical full-color Dev Guild mascot: the fox tile with a gold ring |
| [`dev-tools-avatar.png`](dev-tools-avatar.png) | 1024 × 1024 | High-resolution raster of the fox avatar, for places that cannot show SVG |
| [`dev-tools-avatar-dark.svg`](dev-tools-avatar-dark.svg) | 512 × 512 | Avatar on a Midnight Realm plate, for dark surfaces |
| [`dev-tools-avatar-light.svg`](dev-tools-avatar-light.svg) | 512 × 512 | Avatar on a Parchment plate with a bronze ring, for light surfaces |
| [`dev-tools-avatar-mono.svg`](dev-tools-avatar-mono.svg) | 512 × 512 | Single-color fox-head mark (`#8A8175`) for stamps, watermarks, and print |
| [`dev-tools-avatar-badge.svg`](dev-tools-avatar-badge.svg) | 440 × 96 | Horizontal pill badge for dark pages (`Ping-Pong.pro · DEV TOOLS AVATAR · DEV GUILD`) |
| [`dev-tools-avatar-badge-light.svg`](dev-tools-avatar-badge-light.svg) | 440 × 96 | The same badge for light pages |
| [`hero-banner-dark.svg`](hero-banner-dark.svg) | 1280 × 360 | README hero banner for dark themes |
| [`hero-banner-light.svg`](hero-banner-light.svg) | 1280 × 360 | README hero banner for light themes |
| [`architecture-diagram.svg`](architecture-diagram.svg) | 1400 × 960 | System diagram pairing Ping-Pong with Go coordination core and the fox mascot |
| [`dev-tools-avatar-contact-card.svg`](dev-tools-avatar-contact-card.svg) | 1400 × 1000 | Dev Tools Avatar Contact Card (Lifeline): activation callout, MCP tools, API routes |
| [`dev-tools-avatar.contact.json`](dev-tools-avatar.contact.json) | JSON | Machine-readable Contact Card: identity, activation, MCP tools and schemas, API routes |
| `guild/` | 12 JPEGs, 1400 px wide (OpenRouter 1254 × 1254), under 350 KB each | The Dev Guild — Dev Tools Avatar Roster: 11 roster sheets and the OpenRouter hero portrait |

The avatar SVGs embed the painted artwork as a PNG, framed with vector rings, so they stay self-contained everywhere.

## The Dev Guild — Dev Tools Avatar Roster

Twelve uploaded Guild artwork sheets, deduplicated from 20 files (8 exact duplicates removed) and optimized as progressive JPEGs. They are artwork only: the sheets do not add contacts to `web/dev-guild/data/contacts.json`.

| File | Sheet | Characters |
|---|---|---|
| [`guild/guild-01-ai-search-data-browser-automation.jpg`](guild/guild-01-ai-search-data-browser-automation.jpg) | Sheet 1 · AI · Search · Data · Browser Automation | Context7, Context.dev, DataForSEO, SearchAPI.io, E2B, Daytona, Browserbase, Browserless, Browser Use, Steel.dev |
| [`guild/guild-02-api-providers.jpg`](guild/guild-02-api-providers.jpg) | Sheet 2 · API Providers | DeepSeek API, Together AI, Fireworks AI, Cerebras Inference, SambaNova Cloud, NVIDIA NIM, Hugging Face, Cloudflare Workers AI, GitHub Models, Cohere |
| [`guild/guild-03-ai-tools-apis.jpg`](guild/guild-03-ai-tools-apis.jpg) | Sheet 3 · AI Tools & APIs | Moonshot AI, MiniMax, DeepInfra, Nebius Token Factory, Tavily, Exa, Firecrawl, Brave Search API, SerpAPI, Serper |
| [`guild/guild-04-web-data-research-tools.jpg`](guild/guild-04-web-data-research-tools.jpg) | Sheet 4 · Web Data & Research Tools | Jina AI, Apify, ScrapingBee, ScraperAPI, ZenRows, Crawl4AI, Diffbot, Parallel AI, Linkup, You.com API |
| [`guild/guild-05-model-api-providers.jpg`](guild/guild-05-model-api-providers.jpg) | Sheet 5 · Model & API Providers | xAI API, Perplexity API, AI21 Studio, SiliconFlow, Novita AI, Hyperbolic, Replicate, fal.ai, Alibaba Model Studio, Zhipu AI |
| [`guild/guild-06-agent-infrastructure-automation.jpg`](guild/guild-06-agent-infrastructure-automation.jpg) | Sheet 6 · AI Agent Infrastructure & Automation | AgentQL, Anchor Browser, Stagehand, Kernel, Skyvern, TinyFish, Modal, Composio, Arcade.dev, Pipedream |
| [`guild/guild-07-ml-frameworks-iv.jpg`](guild/guild-07-ml-frameworks-iv.jpg) | Dev Guild IV · Machine learning frameworks and notebooks | Hugging Face, PyTorch, TensorFlow, Jupyter, Ollama, LangChain |
| [`guild/guild-08-core-dev-tools.jpg`](guild/guild-08-core-dev-tools.jpg) | Core developer tools | Docker, Git, Python, Rust, PostgreSQL, Codex |
| [`guild/guild-09-web-runtimes-v.jpg`](guild/guild-09-web-runtimes-v.jpg) | Dev Guild V · Web languages, runtimes, and backends | JavaScript, Node.js, npm, Vite, Vue, Svelte, Deno, Bun, GraphQL, Supabase |
| [`guild/guild-10-testing-pipelines-data-vi.jpg`](guild/guild-10-testing-pipelines-data-vi.jpg) | Dev Guild VI · Testing, pipelines, and data | Playwright, Selenium, Jest, Vitest, Cypress, GitHub Actions, Apache Airflow, Apache Kafka, DuckDB, SQLite |
| [`guild/guild-11-coding-agents-vii.jpg`](guild/guild-11-coding-agents-vii.jpg) | Dev Guild VII · AI coding agents | MetaGPT, GPT Engineer, GPT Pilot, AutoGPT, Open SWE, Grok Build, Grok CLI, DeepSeek Harness, Coro Code, MoCode |
| [`guild/guild-openrouter.jpg`](guild/guild-openrouter.jpg) | OpenRouter hero portrait | OpenRouter: multi-model routing, fallback, and open APIs |

<p align="center">
  <img src="guild/guild-openrouter.jpg" alt="OpenRouter hero portrait" width="360">
  <img src="guild/guild-08-core-dev-tools.jpg" alt="The Dev Guild roster: core developer tools" width="520">
</p>

The full showcase is in the [root README](../../README.md#the-dev-guild--dev-tools-avatar-roster).

## Color tokens

From [`docs/brand/tokens.css`](../../docs/brand/tokens.css):

| Token | Dark | Light | Meaning |
|---|---|---|---|
| Background | `#090E20` Midnight Realm | `#F5EBDD` Parchment | Page background / app icon plate |
| Surface | `#15213B` Guild Navy | `#FFFFFF` | Cards and sheets |
| Identity | `#EBC66E` Royal Gold | `#7A5C14` Bronze | Names, crests, the avatar ring |
| Action | `#0A62C4` | `#0A62C4` | Buttons, outgoing bubble |
| AI | `#A78BFA` Arcane Violet | `#6D4FD8` | Agent and model markers |
| Link | `#61DBF5` Cyber Cyan | `#08677F` | Links, icon handoff dot, technical highlights |
| Verified | `#69D9A6` Emerald Forge | `#1A6B47` | Checks passed |
| Danger | `#FF777E` Ember Red | `#C2333B` | Errors |

The live Ping-Pong app (`web/dev-guild/app/globals.css`, `iphone-pro-max.css`) uses the same gold `#EBC66E` community accent and action blue `#0A62C4`, on an OLED black `#000000` stage and light iOS surface `#F2F2F7`.

## Typography

- **Product UI & wordmark:** `-apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro Display", system-ui, sans-serif` (and `'Inter Tight', 'Inter'` in SVG wordmarks).
- **Community headings:** `Cinzel` (700/600), fallback Georgia.
- **Code & ledger metadata:** `JetBrains Mono` / `ui-monospace`.

## Usage rules

- **Ping-Pong vs Dev Guild:** Use `Ping-Pong` (`ping-pong.pro`) for product chrome, navigation, manifests, verification codes, and link actions; keep `Dev Guild` and the fox for the character community inside the workspace.
- **Small sizes:** Use `mark-tiny.svg` below 24 px; use `mark.svg` at 24 px and above. Maintain clear space of at least the central dot diameter.
- **iOS & maskable plates:** Keep `apple-touch-icon.png` and `icon-180.png` opaque (`#090E20`, zero transparency). Keep at least 14% safe padding (generated at 22%) on `maskable-512.png` so circular/squircle crops never clip bubbles.
- **Regenerate derivatives cleanly:** Never hand-edit PNGs or `.ico` files; run `python3 scripts/render_brand_assets.py`.
- **Fox preservation:** Keep the fox's proportions, rings, and clear space (>= 1/8 width); always include descriptive alt text, and never present third-party character art as third-party endorsements.

## Dev Tools Avatar Contact Card (Lifeline)

<p align="center">
  <img src="dev-tools-avatar-contact-card.svg" alt="Dev Tools Avatar Contact Card (Lifeline): activate with a model API key only, with the Dev Tools MCP tools and API schemas" width="100%">
</p>

The **Dev Tools Avatar Contact Card** is the avatar's lifeline: one place that names the avatar, shows how to activate model-backed replies, and lists the Dev Tools MCP tools and API schemas. The machine-readable card is [`assets/brand/dev-tools-avatar.contact.json`](dev-tools-avatar.contact.json). It is a descriptive reference and contains no secrets. Inside the app, the same Lifeline is shown on every avatar contact card from `web/dev-guild/data/lifeline.json`, a separately maintained copy.

**Lifeline: activate with a model API key.** Model-backed replies also need `GUILD_OWNER_TOKEN` (or `GUILD_ACCESS_CODE`) to seal sessions; without it the server returns 503. The Dev Guild chat replies through a model provider, so one supported model key on the server plus that session key is needed:

| Setting | Provider | Role |
|---|---|---|
| `GOOGLE_GENERATIVE_AI_API_KEY` | Google Gemini (free key from Google AI Studio) | Primary key |
| `GROQ_API_KEY` | Groq free tier | Fallback after Gemini, or its own preset |
| `OPENROUTER_API_KEY` | OpenRouter free models (ids ending in `:free`) | Fallback after Gemini and Groq, or its own preset |
| `HF_TOKEN` | Hugging Face router | Preset |
| `OLLAMA_HOST` | Self-hosted Ollama (a host, not a key) | Preset |

Keys are read server-side only. Never commit a key. Owner sign-in (`GUILD_OWNER_TOKEN`, `GUILD_PIN_HASH`) and durable storage (`GUILD_STORE`, `DATABASE_URL`) control access and persistence; they are separate from model activation.

Lifeline bootstrap:

```sh
git clone https://github.com/DeontewattsV1/Collaborate.asciidoc
cd Collaborate.asciidoc/web/dev-guild
cp .env.example .env.local
# set GOOGLE_GENERATIVE_AI_API_KEY in .env.local (plus GUILD_OWNER_TOKEN and GUILD_PIN_HASH for owner sign-in)
npm install && npm run dev
```

### Dev Tools MCP Tools & API Schemas

The developer-tool surfaces listed on the Dev Tools Avatar Contact Card. Every name below was read from the source on `main`.

### MCP servers (stdio, JSON-RPC 2.0)

| Server | Command | Source | Methods |
|---|---|---|---|
| Signed broker MCP | `collaborate mcp [--repo DIR] --agent ID` | [`internal/mcpserver/server.go`](../../internal/mcpserver/server.go) | `initialize`, `ping`, `notifications/initialized`, `tools/list`, `tools/call` |
| Local pilot MCP | `collab mcp` | [`cmd/collab/mcp.go`](../../cmd/collab/mcp.go), [`docs/MCP.md`](../../docs/MCP.md) | `initialize`, `ping`, `tools/list`, `tools/call` |

**Broker MCP tools** (`collaborate mcp`). `tools/list` returns only the tools the agent is authorized for (`mcp:<tool>` in the registry). Every input schema is an object with `additionalProperties: false`.

| Tool | Required input | Optional input | Purpose |
|---|---|---|---|
| `collaborate_claim` | `intent` (string), `paths` (string[], min 1) | — | Request non-overlapping path leases before editing |
| `collaborate_renew` | — | — | Renew this agent's active path leases |
| `collaborate_release` | `paths` (string[], min 1) | — | Release this agent's leases for the given paths |
| `collaborate_say` | `message` (string) | — | Send a message to the shared collaboration ledger |
| `collaborate_inbox` | — | `after` (integer, min 0) | Read shared messages after a ledger sequence number |
| `collaborate_receipt` | `commit` (string, full Git object ID) | — | Ask the broker to derive a Git receipt; changed paths must have valid leases |

Tool results are MCP text content; a failure returns the error text with `isError: true`.

**Pilot MCP tools** (`collab mcp`), from the separate local pilot with a shared token:

| Tool | Required input | Optional input |
|---|---|---|
| `collab_register` | `agent`, `model` (strings) | — |
| `collab_say` | `agent`, `to`, `body` (strings) | — |
| `collab_claim` | `agent`, `path` (strings) | `ttl_seconds` (integer) |
| `collab_renew` | `agent`, `lease_id` (strings) | `ttl_seconds` (integer) |
| `collab_release` | `agent`, `lease_id` (strings) | — |
| `collab_receipt` | `agent`, `commit`, `summary` (strings), `paths` (string[]) | — |
| `collab_events` | — | `after` (integer) |

**Dev Guild chat tools** the model may call (`web/dev-guild/lib/tools.js`):

| Tool | Input schema | Purpose |
|---|---|---|
| `read_repo_file` | `{ path: string }`, required `path` | Read one file in the guild checkout; parent paths, `.env`, keys, and the signed log are refused |
| `lookup_log` | `{}` | Read the latest signed lines in this thread |
| `handoff` | `{ task: string, assignee: string, status: "open" \| "handed-off" \| "done" }`, all required | Write a task card and hand it to another character |

### HTTP APIs

**Signed broker** (`internal/broker/server.go`, `collaborate serve`). Signed routes require the `X-Collab-Agent`, `X-Collab-Session`, `X-Collab-Timestamp`, `X-Collab-Nonce`, and `X-Collab-Signature` headers; operator routes require `X-Collab-Admin-Token`.

| Method & path | Auth | Request body (JSON fields) |
|---|---|---|
| `GET /health` | none | — |
| `POST /v1/sessions` | operator | `id`, `repo`, `trunk` |
| `POST /v1/agents?session=…` | operator | `agent`, `model`, `pubkey` |
| `POST /v1/claim` | signed | `intent`, `paths` |
| `POST /v1/release` | signed | `paths` |
| `POST /v1/renew` | signed | — |
| `POST /v1/say` | signed | `body` |
| `POST /v1/key/rotate` | signed | `pubkey` |
| `POST /v1/key/revoke` | signed | `version` |
| `POST /v1/receipt` | signed | `commit` |
| `POST /v1/worktree` | signed | `branch` |
| `POST /v1/write` | signed | `path`, `content` |
| `POST /v1/submit` | signed | `commit`, `branch` |
| `POST /v1/review` | signed | `queue_id`, `verdict`, `reason` |
| `POST /v1/integrate` | signed | `queue_id` |
| `GET /v1/leases`, `GET /v1/events`, `GET /v1/queue`, `GET /v1/verify`, `GET /v1/doc` | signed | — |
| `GET /v1/export?session=…` | operator | — |

**Local pilot broker** (`internal/collab/http.go`, `collab`): `GET /healthz`, `POST /v1/register`, `POST /v1/message`, `POST /v1/lease`, `POST /v1/renew`, `POST /v1/release`, `POST /v1/receipt`, `POST /v1/gate`, `GET /v1/events`, `GET /v1/watch`.

**Shared agent terminal** (`internal/agentterm/server.go`): `GET /` (web view), `GET /api/info`, `GET /api/state`, `GET /api/log?since=…`, `GET /api/verify`, `GET /api/stream`, `POST /api/clock-in`, `POST /api/entries`. Log entries carry `seq`, `time`, `prev`, `kind`, `session`, `agent`, `nonce`, `body`, `agent_sig`, `hash`, `server_sig`.

**Dev Guild guild owner API** (`internal/guild/http.go`, `cmd/guild`): `GET /v1/health`, `GET /v1/characters`, `GET|POST /v1/threads`, `GET|POST /v1/threads/{id}/messages`, `POST /v1/threads/{id}/lines`, `POST /v1/threads/{id}/respond`, `GET /v1/files`, `POST /v1/search`.

**Dev Guild Next.js routes** (`web/dev-guild/app/api/`):

| Method & path | Notes |
|---|---|
| `GET /api/health` | `{ ok, store, db, uploads }` |
| `GET /api/session` | Current role, participant, and group |
| `GET /api/auth/methods` | `{ pin: boolean }` |
| `POST /api/login`, `POST /api/logout` | PIN sign-in and sign-out |
| `GET /api/guild/directory` | Public directory index |
| `GET /api/guild/search` | Search |
| `GET\|POST /api/guild/agents` | Custom agents (owner only for POST) |
| `GET\|POST /api/guild/[...path]` | Guild v1 paths: `v1/characters`, `v1/threads`, `v1/threads/{id}/messages`, reactions, `v1/group`, `v1/group/members` |
| `POST /api/guild/stream` | Streamed replies; body fields include `thread`, `text`, `speakerId`, `replyTo`, `attachments`, `history` |
| `GET\|POST /api/guild/workflow` | Claims, tasks, reviews, audit chain derived from the transcript |
| `GET /api/guild/invite`, `POST /api/guild/invite/join`, `GET\|POST /api/guild/invite/message` | Invites |
| `GET\|POST /api/guild/secrets`, `POST /api/guild/secrets/[secret]`, `GET /api/guild/secrets/audit` | Guild secret vault |
| `POST /api/rooms` | `{ title }`; creates a durable room |
| `GET\|POST /api/rooms/[room]/messages` | `?after=<seq>`; POST `{ text, files? }` with optional `Idempotency-Key` |
| `POST\|DELETE /api/rooms/[room]/members` | Membership |
| `POST /api/rooms/[room]/attachments`, `GET /api/rooms/[room]/attachments/[file]` | Attachments (uploads stay fail-closed) |
| `GET\|POST /api/rooms/[room]/secrets`, `POST\|DELETE /api/rooms/[room]/secrets/[secret]`, `POST /api/rooms/[room]/secrets/[secret]/handle`, `POST /api/rooms/[room]/secrets/redeem`, `GET /api/rooms/[room]/secrets/audit` | Room secret drop |
| any `/api/[...notfound]` | JSON 404 for unknown API paths |

There is no OpenAPI document in the repository; the JSON Schemas that do exist are the MCP `inputSchema` objects above and [`.github/agent-registry.schema.json`](../../.github/agent-registry.schema.json).
