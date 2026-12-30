# Dev Tools Avatar Contact Card (Lifeline), MCP Tools & HTTP APIs

<p align="center">
  <img src="../assets/brand/dev-tools-avatar-contact-card.svg" alt="Dev Tools Avatar Contact Card (Lifeline): activate with a model API key only, with the Dev Tools MCP tools and API schemas" width="100%">
</p>

The **Dev Tools Avatar Contact Card** is the avatar's lifeline: one place that names the avatar, shows how to activate model-backed replies, and lists the Dev Tools MCP tools and API schemas. The machine-readable card is [`assets/brand/dev-tools-avatar.contact.json`](../assets/brand/dev-tools-avatar.contact.json). It is a descriptive reference and contains no secrets. Inside the app, the same Lifeline is shown on every avatar contact card from [`web/dev-guild/data/lifeline.json`](../web/dev-guild/data/lifeline.json).

**Lifeline: activate with a model API key only.** Ping-Pong chat replies run through a model provider, so one supported model key on the server is all that model-backed replies need:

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

## Dev Tools MCP Tools & API Schemas

The developer-tool surfaces associated with the Dev Tools Avatar. The canonical brand-kit copy is in [`assets/brand/README.md`](../assets/brand/README.md). Every name below was read from the source on `main`.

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

**Ping-Pong (`Dev Guild`) chat tools** the model may call ([`web/dev-guild/lib/tools.js`](../web/dev-guild/lib/tools.js)):

| Tool | Input schema | Purpose |
|---|---|---|
| `read_repo_file` | `{ path: string }`, required `path` | Read one file in the guild checkout; parent paths, `.env`, keys, and the signed log are refused |
| `lookup_log` | `{}` | Read the latest signed lines in this thread |
| `handoff` | `{ task: string, assignee: string, status: "open" \| "handed-off" \| "done" }`, all required | Write a task card and hand it to another character |

## HTTP APIs

**Signed broker** ([`internal/broker/server.go`](../internal/broker/server.go), `collaborate serve`). Signed routes require the `X-Collab-Agent`, `X-Collab-Session`, `X-Collab-Timestamp`, `X-Collab-Nonce`, and `X-Collab-Signature` headers; operator routes require `X-Collab-Admin-Token`.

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

**Local pilot broker** ([`internal/collab/http.go`](../internal/collab/http.go), `collab`): `GET /healthz`, `POST /v1/register`, `POST /v1/message`, `POST /v1/lease`, `POST /v1/renew`, `POST /v1/release`, `POST /v1/receipt`, `POST /v1/gate`, `GET /v1/events`, `GET /v1/watch`.

**Shared agent terminal** ([`internal/agentterm/server.go`](../internal/agentterm/server.go)): `GET /` (web view), `GET /api/info`, `GET /api/state`, `GET /api/log?since=…`, `GET /api/verify`, `GET /api/stream`, `POST /api/clock-in`, `POST /api/entries`. Log entries carry `seq`, `time`, `prev`, `kind`, `session`, `agent`, `nonce`, `body`, `agent_sig`, `hash`, `server_sig`.

**Owner API** ([`internal/guild/http.go`](../internal/guild/http.go), `cmd/guild`): `GET /v1/health`, `GET /v1/characters`, `GET|POST /v1/threads`, `GET|POST /v1/threads/{id}/messages`, `POST /v1/threads/{id}/lines`, `POST /v1/threads/{id}/respond`, `GET /v1/files`, `POST /v1/search`.

**Ping-Pong Next.js routes** (`web/dev-guild/app/api/`):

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
| `GET\|POST /api/guild/secrets`, `POST /api/guild/secrets/[secret]`, `GET /api/guild/secrets/audit` | Secret vault |
| `POST /api/rooms` | `{ title }`; creates a durable room |
| `GET\|POST /api/rooms/[room]/messages` | `?after=<seq>`; POST `{ text, files? }` with optional `Idempotency-Key` |
| `POST\|DELETE /api/rooms/[room]/members` | Membership |
| `POST /api/rooms/[room]/attachments`, `GET /api/rooms/[room]/attachments/[file]` | Attachments (uploads stay fail-closed) |
| `GET\|POST /api/rooms/[room]/secrets`, `POST\|DELETE /api/rooms/[room]/secrets/[secret]`, `POST /api/rooms/[room]/secrets/[secret]/handle`, `POST /api/rooms/[room]/secrets/redeem`, `GET /api/rooms/[room]/secrets/audit` | Room secret drop |
| any `/api/[...notfound]` | JSON 404 for unknown API paths |

There is no OpenAPI document in the repository; the JSON Schemas that do exist are the MCP `inputSchema` objects above and [`.github/agent-registry.schema.json`](../.github/agent-registry.schema.json).

---

- See [`CLI.md`](CLI.md) for the broker CLI walkthrough, [`MCP.md`](MCP.md) for stdio MCP configuration, [`GUILD-ROSTER.md`](GUILD-ROSTER.md) for the 12-sheet character roster, and [`../README.md`](../README.md) for the overview.
