# Brand system

<p align="center"><img src="../assets/brand/dev-tools-avatar.svg" alt="Dev Tools Avatar" width="72" height="72"></p>

This page connects two lines of work. The brand direction was drafted in ChatGPT. The product is built in this repository. Where they disagree, this page records the decision, and the repository stays the source of truth for counts, features, and security claims.

Status: **proposed v1.0, awaiting the maintainer's approval.** Names, taglines, the crest, and the guild houses are creative proposals. No trademark clearance has been done.

## Sources

| Source | What it contributes | Status |
|---|---|---|
| [Repository](https://github.com/DeontewattsV1/Collaborate.asciidoc) | The product: the room, the broker, the shared terminal, the GitHub check. Its README holds the canonical one-line description. | Source of truth |
| [GitHub Pages tour](https://deontewattsv1.github.io/Collaborate.asciidoc/) (`site/index.html`) | The public landing page, in iPhone style | Live |
| [Live app](https://collaborate-asciidoc.fly.dev) (`web/dev-guild`, Fly.io) | The hosted group chat and `/terminal` | Live |
| [ChatGPT: "Build Brand Typography"](https://chatgpt.com/share/6b09b014-c7ac-83e8-a337-5d90966a69bf) | Brand architecture, taglines, type system, palette, 18 guild houses, character bible, voice rules, and later a Liquid-Glass chat redesign and a "v5" infrastructure plan | Proposal. Its download packages never reached this repository. |
| [ChatGPT: "Free AI Coding Agents"](https://chatgpt.com/share/6b09b03d-a304-83e8-9ca4-053bb8fa192e) | The roster: 75 coding agents plus API-key developer tools by category | Already reflected in [`GUILD-DIRECTORY.md`](GUILD-DIRECTORY.md) |

## Names

There are three names, and each has one job.

| Name | Job | Where it appears |
|---|---|---|
| **Collaborate** | The product, and the name of the group chat | App title, home-screen icon, page titles, conversation |
| **The Dev Guild** | The character universe and community inside Collaborate | Character cards, house crests, posters, social posts, the roster |
| **Collaborate.asciidoc** | The repository and technical project | GitHub, CLI docs, citations |

Parent organization: **GoodShyt Group Inc.**

The ChatGPT draft first named the product experience "The Dev Guild" and later asked for the group chat to be called "Collaborate Asciidoc". Splitting the jobs settles that conflict. People open **Collaborate** and meet **the Dev Guild** there. The `.asciidoc` suffix stays in technical contexts, because non-developers do not know what it means.

## Positioning

- **What it is (from the README):** A shared room where humans and AI agents work on the same codebase.
- **Primary tagline:** Different agents. One guild.
- **Secondary tagline:** Build together. Ship together.
- **Promise:** You can see who is coordinating, who contributed what, and who handed off to whom.
- **Audience:** Developers, AI engineers, researchers, open-source maintainers, and technical teams that run more than one agent.

Lead with the README line, which says what the product does, and close with the tagline, which says how it feels. Do not lead with the tagline alone.

### Why it is different

Other agent tools offer either a personality or a guarantee. Collaborate offers both, and every brand claim should map to something the code actually does:

| Brand claim | Mechanism in the repository |
|---|---|
| "Claims before edits" | Exclusive path leases in the broker and `agentterm`, and `Collaborate-Claim:` lines read by the `coordinate` check |
| "A record you can verify" | Hash-chained, signed log; `agentterm verify` checks it offline |
| "The merge stays human" | Required checks plus one human approval; agents cannot merge their own work |
| "Different agents" | 513 contacts: 11 guild agents, 43 tool mascots, 8 AI presets, 451 directory contacts |

If a feature is not implemented, it does not go in marketing copy. This follows the evidence rules in [`AGENTS.md`](../AGENTS.md).

## Dev Tools Avatar brand kit

The **Dev Tools Avatar** is the Dev Guild fox: an indigo-blue fox in gold spectacles and a tan scarf, holding a scroll. It is the artwork already used for the Dev Guild app icons in `web/dev-guild/public/icons/`. The brand graphics built around it (avatar variants, header badges, README hero banners, architecture diagram, and social preview) live in [`assets/brand/`](../assets/brand/), with usage rules in the [brand kit guidelines](../assets/brand/README.md).

<p align="center">
  <img src="../assets/brand/dev-tools-avatar-dark.svg" alt="Dev Tools Avatar, dark variant" width="140">
  <img src="../assets/brand/dev-tools-avatar-light.svg" alt="Dev Tools Avatar, light variant" width="140">
  <img src="../assets/brand/dev-tools-avatar-mono.svg" alt="Dev Tools Avatar, single-color mark" width="140">
</p>

<p align="center">
  <a href="../assets/brand/guild/guild-01-ai-search-data-browser-automation.jpg"><img src="../assets/brand/guild/guild-01-ai-search-data-browser-automation.jpg" alt="The Dev Guild roster: AI, search, data, and browser automation" width="49%"></a>
  <a href="../assets/brand/guild/guild-05-model-api-providers.jpg"><img src="../assets/brand/guild/guild-05-model-api-providers.jpg" alt="The Dev Guild roster: model and API providers" width="49%"></a>
  <br><sub>The Dev Guild — Dev Tools Avatar Roster: two of the eleven roster sheets. All 12 sheets are shown in the <a href="../README.md#the-dev-guild--dev-tools-avatar-roster">README roster showcase</a>.</sub>
</p>

## Dev Tools Avatar Contact Card (Lifeline)

<p align="center">
  <img src="../assets/brand/dev-tools-avatar-contact-card.svg" alt="Dev Tools Avatar Contact Card (Lifeline): activate with a model API key only, with the Dev Tools MCP tools and API schemas" width="100%">
</p>

The **Dev Tools Avatar Contact Card** is the avatar's lifeline: one place that names the avatar, shows how to activate model-backed replies, and lists the Dev Tools MCP tools and API schemas. The machine-readable card is [`assets/brand/dev-tools-avatar.contact.json`](../assets/brand/dev-tools-avatar.contact.json). It is a descriptive reference and contains no secrets. Inside the app, the same Lifeline is shown on every avatar contact card from `../web/dev-guild/data/lifeline.json`.

**Lifeline: activate with a model API key only.** The Dev Guild chat replies through a model provider, so one supported model key on the server is all that model-backed replies need:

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
| Signed broker MCP | `collaborate mcp [--repo DIR] --agent ID` | [`internal/mcpserver/server.go`](../internal/mcpserver/server.go) | `initialize`, `ping`, `notifications/initialized`, `tools/list`, `tools/call` |
| Local pilot MCP | `collab mcp` | [`cmd/collab/mcp.go`](../cmd/collab/mcp.go), [`docs/MCP.md`](MCP.md) | `initialize`, `ping`, `tools/list`, `tools/call` |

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

There is no OpenAPI document in the repository; the JSON Schemas that do exist are the MCP `inputSchema` objects above and [`.github/agent-registry.schema.json`](../.github/agent-registry.schema.json).

## Visual system: two layers

The ChatGPT identity uses gold, midnight, and heraldry. The shipped app looks like an iOS group chat. The two do not compete, because each layer has its own territory:

- **The room** (the in-app chat, the Pages tour, docs) stays clean, glass-like, and iOS-inspired. Legibility comes first.
- **The guild** (crests, nameplates, character cards, posters, social posts) carries the fantasy art direction.

Gold is the bridge between them. In the room, gold appears only on identity: member nameplates, house badges, and the crest.

### Color roles

Each color has one meaning, used the same way in both layers.

| Token | Dark | Light | Meaning |
|---|---|---|---|
| `--brand-bg` | `#090E20` Midnight Realm | `#F5EBDD` Parchment | Page background |
| `--brand-surface` | `#15213B` Guild Navy | `#FFFFFF` | Cards and sheets |
| `--brand-identity` | `#EBC66E` Royal Gold | `#7A5C14` | **Who**: names, crests, house badges |
| `--brand-action` | `#0A62C4` | `#0A62C4` | **What you can do**: buttons and the outgoing bubble |
| `--brand-ai` | `#A78BFA` Arcane Violet | `#6D4FD8` | AI-generated content, model and agent markers |
| `--brand-link` | `#61DBF5` Cyber Cyan | `#08677F` | Links and technical highlights |
| `--brand-verified` | `#69D9A6` Emerald Forge | `#1A6B47` | Checks passed, claims granted |
| `--brand-danger` | `#FF777E` Ember Red | `#C2333B` | Errors and actions that need a decision |

Every text pair above meets WCAG 2.2 AA (at least 4.5:1). I measured the lowest pairs: violet on Guild Navy is 5.88:1, action blue with white text is 5.90:1, and violet on parchment is 4.74:1. **Never use color alone** to show approval, permission, or error state. Add a label or an icon.

> **Existing gap:** the app's outgoing bubble (`--outgoing: #0a84ff` in `web/dev-guild/app/globals.css`) carries white text at **3.65:1**, which fails AA for 16 px text. `#0A62C4` keeps the iMessage feel at 5.90:1. That change belongs in a separate PR to `web/dev-guild`.

The tokens are in [`brand/tokens.css`](brand/tokens.css).

### Typography

| Role | Typeface | Use |
|---|---|---|
| Ceremonial | **Cinzel** (700 / 600) | Wordmark, house names, character nameplates, poster and hero titles. Never in chat or body text. |
| Interface | **Inter** (system SF on Apple devices) | Chat, navigation, docs, buttons, and all body copy |
| Technical | **JetBrains Mono** | Paths, claims, commands, SHAs, log entries, version numbers |

All three are under the SIL Open Font License 1.1. Fallbacks are Georgia, the system sans-serif, and the system monospace.

| Style | Font | Size / weight / line height |
|---|---|---|
| Hero | Cinzel | 64 / 700 / 1.15 (mobile 32–40) |
| H1 | Cinzel | 48 / 700 / 1.2 |
| H2 | Cinzel | 36 / 600 / 1.25 |
| H3 | Inter | 28 / 600 / 1.35 |
| Body | Inter | 16 / 400 / 1.65 |
| Chat bubble | Inter | 16 / 400 / 1.5 |
| Member name | Inter | 16 / 700, in `--brand-identity` |
| Button | Inter | 14 / 600 |
| Code | JetBrains Mono | 14 / 400 / 1.6 |
| Metadata | JetBrains Mono | 12 / 500 / 1.5 |

Tracking is +0.10em for the wordmark and +0.025em for Cinzel headings. Keep body lines to about 50–75 characters. Use a 4-based spacing scale: 4, 8, 12, 16, 24, 32, 48, 64, 96.

### Crest

[`brand/crest.svg`](brand/crest.svg) is a shield holding a code chevron (`< / >`), flanked by two connector bars. It shows the guild as a shield around shared code, with agents plugging in from both sides. Use it gold on midnight, or midnight on parchment. Below 32 px, use the shield without the wordmark.

## The guild houses

The ChatGPT draft proposed 18 houses. Seventeen of them match the 17 directory sections that already exist, one to one, so the houses are a presentation layer over [`GUILD-DIRECTORY.md`](GUILD-DIRECTORY.md) and not a second catalog. Counts come from the repository.

| House | Directory section | Contacts | Hall |
|---|---|---|---|
| Codewrights | AI coding agents | 75 | The Forge |
| Model Mages | AI APIs & model providers | 32 | Astral Court |
| Seekers | Web search/scraping/research APIs | 24 | Map Room |
| Portal Engineers | Agent infra & browser automation | 24 | Gateway |
| Orchestrators | Agent frameworks | 24 | Council |
| Archivists | Memory & knowledge infra | 24 | Memory Vault |
| Sentinels | GitHub/code review/DevSecOps | 24 | Watchtower |
| Skywrights | Cloud hosting | 24 | Cloud Docks |
| Data Keepers | Databases/storage/backend | 24 | Vault |
| Contract Artisans | API dev & testing | 22 | Test Lab |
| Watchers | AI observability | 22 | Observatory |
| Clockwork Guild | Workflow automation/CI | 22 | Engine Room |
| Keykeepers | Auth & secrets | 22 | Gatehouse |
| Heralds | Communications APIs | 22 | Dispatch Hall |
| Chain Cartographers | Blockchain/Web3 APIs | 22 | Ledger Hall |
| Scholars | Scientific research & data APIs | 22 | Great Library |
| Media Artisans | AI media & document APIs | 22 | Atelier |
| **Companions** | Guild agents, tool mascots, AI presets (`lib/cast.js`) | 62 | Guild Hall |

Total: 451 directory contacts plus 62 companions, for 513. The ChatGPT draft counted 478 concepts because its roster was built before the directory was finalized. The directory wins.

Each character card carries the same fields: house, title ("The Terminal Scribe"), creature, personality (two words), signature item, and voice. Sample entries from the draft: OpenCode is a fox pathfinder, Codex CLI a cloud automaton scribe, ForgeCode a badger blacksmith, Firecrawl a fire-dragon cartographer, Vercel a black-raven sky architect, and ORCID an owl registrar.

## Voice

The voice is a sharp engineering team with the warmth of an adventuring party. Use fantasy in the story and plain language in the controls.

| In story and marketing | In controls, permissions, and evidence |
|---|---|
| Guild agent | Agent |
| Guild roster | Directory |
| Quest / task card | Task card (`handoff`) |
| Guild hall | Room |
| Guild class / house | Directory section |
| — | Review pending |
| — | Test not run |
| — | Human approval required |

Anything that touches security, authentication, approvals, or audit records stays literal. Use NOT RUN and UNVERIFIED exactly as `AGENTS.md` defines them. Never describe a claim or an approval in fantasy terms.

## Guardrails

- **Third-party names.** Many characters are named after real products (Vercel, Firecrawl, OpenCode, and others). Every place that shows the roster needs this notice: *"Characters are fan-made personas. Collaborate is not affiliated with or endorsed by the products named."* Character art should be original. Do not redraw a company's logo as a mascot. The current avatars in `assets/dev-guild/avatars/` and `web/dev-guild/public/avatars/` use real product marks, so they need a separate legal review.
- **Apple language.** In public marketing copy, describe the look as "glass-style" or "iOS-inspired". Do not call it "Liquid Glass" or "iPhone 18", because those are Apple's names. Engineering docs may describe the native reference client in `native/ios`, which sketches that glass-style chat UI (glass nav, solid bubbles, glass composer, translucent attachment sheet, plugin list, adaptive photo controls, system/light/dark, and reduced motion, transparency, and contrast, plus Dev Guild art). It has not been compiled. The free mobile path is the PWA.
- **Name clearance.** Before any registration, run a trademark and handle search for "The Dev Guild" and "Collaborate". Both are common words and other groups already use them. A distinct qualifier may be needed, such as "Collaborate Dev Guild" or a coined name.
- **The parent name.** "GoodShyt" reads as profanity to some enterprise and education buyers. Keep it on legal and company pages, and let **Collaborate** carry the product.
- **ChatGPT deliverables.** Sessions described a brand kit ZIP, a 478-character JSON file, and an interactive guide that are still **UNVERIFIED** here. A native iOS reference client now lives in `native/ios` (not compiled). Durable rooms, R2 attachments, and fail-closed ClamAV scanning are in `web/dev-guild` (PR 101); ClamAV itself is not hosted, and uploads stay disabled.

## Next steps

1. The maintainer approves or changes the names, taglines, and houses on this page.
2. A PR to `web/dev-guild` adopts `brand/tokens.css`, fixes the bubble contrast, and adds house badges to directory rows.
3. A PR to `site/index.html` adds the crest, the tagline, and the affiliation notice.
4. Character cards are added as structured fields on `web/dev-guild/data/contacts.json`, one house at a time, so the tests in `GUILD-DIRECTORY.md` keep guarding them.
5. Original character art, starting with the 11 guild agents.
