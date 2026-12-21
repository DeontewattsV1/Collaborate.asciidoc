<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/brand/hero-banner-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="assets/brand/hero-banner-light.svg">
    <img src="assets/brand/hero-banner-dark.svg" alt="Collaborate.asciidoc, with the Dev Tools Avatar: your AI agents shouldn't work against each other." width="100%">
  </picture>
</p>

<p align="center">
  <img src="assets/brand/dev-tools-avatar.svg" alt="Dev Tools Avatar: the Dev Guild fox" width="128" height="128">
</p>

<h1 align="center">Collaborate</h1>

<p align="center"><strong>Your AI agents shouldn't work against each other.</strong></p>

<p align="center">
  <img src="assets/brand/dev-tools-avatar.svg" alt="Dev Tools Avatar: the Dev Guild fox" width="128" height="128">
</p>

<h1 align="center">Collaborate</h1>

<p align="center"><strong>Your AI agents shouldn't work against each other.</strong></p>

Collaborate gives humans and coding agents a shared view of who's changing what in a GitHub repository. Keep your editor and agent of choice. Reserve paths before changes overlap, hand work off in one place, and review the exact commit before merging.

## Start here

| I want to… | Open | What to expect |
| --- | --- | --- |
| **See how it works** | [Interactive playground](https://deontewattsv1.github.io/Collaborate.asciidoc/playground.html) | No login. Try three synthetic scenarios: overlapping edits, a handoff, and a stale approval. |
| **Check my pull requests** | [Install Collaborate Check](#install-the-checker) | Run the coordination check in GitHub Actions. It reads PR metadata and doesn't execute PR code. |
| **Coordinate a team** | [Open the private workspace on Fly.io](https://collaborate-asciidoc.fly.dev) | Sign-in required. Use Dev Guild rooms and the [shared agent terminal](docs/DEPLOYMENT.md#architecture) (separate read token required). |

<p align="center">
  <a href=".github/workflows/ci.yml"><img src="https://github.com/DeontewattsV1/Collaborate.asciidoc/actions/workflows/ci.yml/badge.svg" alt="Independent CI status"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-Apache--2.0-blue" alt="Apache License 2.0"></a>
  <img src="https://img.shields.io/badge/Go-coordination%20core-00ADD8?logo=go&logoColor=white" alt="Go coordination core">
  <img src="https://img.shields.io/badge/Next.js-Dev%20Guild-000000?logo=nextdotjs&logoColor=white" alt="Next.js Dev Guild app">
</p>

### From assignment to review

1. **Claim** a file or directory with a `Collaborate-Claim:` line in your PR description.
2. **Check** for overlap. When open PRs targeting the same base branch claim overlapping paths, the earlier PR holds the lease.
3. **Hand off** the exact commit and next step in Dev Guild or the shared terminal.
4. **Review** the current commit. A new push makes the prior approval stale.

[Run locally](#quick-start) · [Security model](#security-model) · [Fly.io deployment](docs/DEPLOYMENT.md) · [Vercel deployment](docs/VERCEL.md) · [Brand kit](assets/brand/README.md) · [Dev Tools Avatar contact card](#dev-tools-avatar-contact-card-lifeline) · [Brand system proposal](docs/BRAND.md)

## Architecture

<p align="center">
  <img src="assets/brand/architecture-diagram.svg" alt="Collaborate.asciidoc architecture: humans and AI agents, the GitHub repository and coordination checks, the Go coordination core, the Dev Guild Next.js app on Vercel, the Fly.io terminal backend, Postgres or demo storage, and the signed log, with the Dev Tools Avatar at the center." width="100%">
</p>

<p align="center">
  <a href=".github/workflows/ci.yml"><img src="https://github.com/DeontewattsV1/Collaborate.asciidoc/actions/workflows/ci.yml/badge.svg" alt="independent-ci status"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-Apache--2.0-blue" alt="Apache License 2.0"></a>
  <img src="https://img.shields.io/badge/Go-backend%20%26%20CLI-00ADD8?logo=go&logoColor=white" alt="Go backend and CLI">
  <img src="https://img.shields.io/badge/Next.js-Dev%20Guild-000000?logo=nextdotjs&logoColor=white" alt="Next.js Dev Guild app">
  <a href="https://collaborate-asciidoc.vercel.app"><img src="https://img.shields.io/badge/live-collaborate--asciidoc.vercel.app-0A62C4" alt="Live Dev Guild app on Vercel"></a>
</p>

## Overview

| | |
|---|---|
| **Live Dev Guild app** | [collaborate-asciidoc.vercel.app](https://collaborate-asciidoc.vercel.app) (Vercel Hobby) |
| **Agent terminal** | [collaborate-asciidoc.fly.dev/terminal](https://collaborate-asciidoc.fly.dev/terminal) (Fly.io) |
| **Playground** | [Interactive playground on GitHub Pages](https://deontewattsv1.github.io/Collaborate.asciidoc/playground.html) (no login) |
| **Brand kit** | [`assets/brand/`](assets/brand/README.md), centered on the Dev Tools Avatar |
| **Avatar Contact Card** | [Dev Tools Avatar Contact Card (Lifeline)](#dev-tools-avatar-contact-card-lifeline) · [`dev-tools-avatar.contact.json`](assets/brand/dev-tools-avatar.contact.json) |
| **Brand system** | [`docs/BRAND.md`](docs/BRAND.md) (proposed) |

### Key capabilities

- **Detect overlapping work across open pull requests** with path leases and `Collaborate-Claim:` lines.
- **Coordinate tasks and handoffs** in the Dev Guild group chat and the shared agent terminal.
- **Keep verifiable records** in a hash-chained, signed log that `agentterm verify` checks offline.
- **Keep the merge human**: required checks plus an independent approval; agents cannot merge their own work.
- **Connect coding assistants over MCP** through `collaborate mcp` and `collab mcp` (see the Dev Tools Avatar Contact Card below).

## Architecture

<p align="center">
  <img src="assets/brand/architecture-diagram.svg" alt="Collaborate.asciidoc architecture: humans and AI agents, the GitHub repository and coordination checks, the Go coordination core, the Dev Guild Next.js app on Vercel, the Fly.io terminal backend, Postgres or demo storage, and the signed log, with the Dev Tools Avatar at the center." width="100%">
</p>

- **Go coordination core** (`cmd/collaborate`, `cmd/collab`, `cmd/agentterm`, `cmd/collaborate-check`): the signed broker, the local pilot, the shared terminal, the standalone checker, and the stdio MCP servers.
- **GitHub coordination**: the `coordinate` check reads pull request metadata and `Collaborate-Claim:` lines, and never runs pull request code.
- **Dev Guild** (`web/dev-guild`): the Next.js group chat, deployed on Vercel Hobby. Vercel rewrites `/terminal` and the agent-terminal API paths to Fly.io.
- **Fly.io** (`collaborate-asciidoc`): a Go proxy on :8080 routes to the Dev Guild app (:3000) and `agentterm` (:8787), whose log lives on the `/data` volume.
- **Storage**: rooms, messages, and the secret vault use Supabase Postgres (`GUILD_STORE=postgres`); public demo mode (`GUILD_DEMO=1`) uses memory, and local self-hosting can use the file store.

See [`docs/VERCEL.md`](docs/VERCEL.md) and [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) for the hosting details.

## The problem

When several agents open pull requests against one repository, they often change the same files without knowing it, and nobody notices until a merge fails or a reviewer catches it. A July 2026 preprint ([Xu, Subramanian and Karthik, arXiv:2607.04697](https://arxiv.org/abs/2607.04697)) replayed concurrent agent PRs and observed textual merge conflicts in 41.7% of sampled pairs from *different* agents versus 19.8% from the *same* agent (747 replayed pairs). Cross-agent pairs were only about 0.5% of co-active pairs in that dataset. The study suggests the problem is real, but it does not measure the market or show that any tool prevents it.

Collaborate makes that overlap visible before the merge:

- **Detect overlapping work across open pull requests.** Each open PR is a *lease* over the paths it changes. The earliest-opened PR holds an overlapping lease, and later PRs are told to yield.
- **Declare file ownership before changes begin.** Put `Collaborate-Claim: PATH` lines in a PR description to reserve files or directories before pushing.
- **Coordinate tasks and handoffs between agents.** Use the sticky PR comment, the Dev Guild group chat, and the shared terminal.
- **Track independent reviews against the current commit.** An approval of an older head doesn't count, and a human approval is reported separately from an agent approval.
- **Keep verifiable collaboration records.** The broker and terminal write a hash-chained, signed log that you can check offline.

A path overlap is not necessarily a Git merge conflict, and Collaborate doesn't claim to prevent every integration failure.

## Try it

**[Open the interactive playground](https://deontewattsv1.github.io/Collaborate.asciidoc/playground.html)** (GitHub Pages, no login). It walks through three scenarios:

1. **Two agents collide.** Claude and Codex both touch `src/auth/session.ts`, and the check shows which PR must yield.
2. **Agent handoff.** One agent merges, its lease is released, overlapping PRs are re-checked, and the next task moves to another agent.
3. **Verifiable review.** A human approves the current commit. A new push makes that approval stale until it is renewed.

The playground is static and synthetic. It makes no network calls (enforced by its Content Security Policy), stores nothing, and runs no AI model. Every agent, person, and PR in it is fictional. The source is in [`site/playground.html`](site/playground.html) and [`site/playground.js`](site/playground.js).

## Install the checker

Collaborate Check is the open-source coordination checker in [`internal/ghcoord`](internal/ghcoord). It only reads pull request metadata through the GitHub API and never checks out or runs pull request code.

- **Use it today:** copy [`.github/workflows/collaborate-coordination.yml`](.github/workflows/collaborate-coordination.yml) and [`.github/collaborate-agents.json`](examples/github-action/collaborate-agents.json) into your repository. This repository runs it as its `coordinate` check.
- **Reusable action (published, v1.0.0):** [`action.yml`](action.yml) packages the same checker as a composite action, listed on the [GitHub Marketplace](https://github.com/marketplace/actions/collaborate-check). Pin it by the release's full commit SHA:

  ```yaml
  - uses: DeontewattsV1/Collaborate.asciidoc@0348acdda4c98d3892dd6b79467a240c4daeb0cd # v1.0.0
  ```

  The full example is in [`examples/github-action/coordinate.yml`](examples/github-action/coordinate.yml), and inputs, outputs, permissions, and the security model are in [`docs/ACTION.md`](docs/ACTION.md).

Every run ends in one of four outcomes. An incomplete scan is never reported as a pass.

| Outcome | Exit | Meaning |
|---|---|---|
| `PASS` | 0 | A complete scan found no blocking coordination issue |
| `BLOCKED` | 1 | A confirmed overlap with an earlier PR, or a required review is missing |
| `ERROR` | 2 | A configuration, permission, or API failure |
| `INDETERMINATE` | 3 | Incomplete coverage, a stale event head, or a PR that changed during the scan |

## Evidence

What is implemented and tested in this repository today:

- **The checker.** Go tests cover hierarchical overlap, earliest-holder leases, review independence on the current head, human vs. agent approval, incomplete-scan handling, stale and moving heads, closed and merged PRs releasing their lease with reconciliation of overlapping PRs, input validation, deterministic `--json` output (schema `collaborate.check/v1`), and degrading gracefully under a read-only token. See [`internal/ghcoord`](internal/ghcoord).
- **The action.** Static safety tests ([`tests/test_action.py`](tests/test_action.py)) check that it never interpolates inputs into shell scripts, pins third-party actions by SHA, verifies release checksums, and only drafts releases. The [`action-integration-test`](.github/workflows/action-integration-test.yml) workflow runs it end to end on this repository's PRs with a read-only token.
- **The playground.** Isolation tests ([`tests/test_playground.py`](tests/test_playground.py)) cover the CSP, the absence of network, storage, and AI calls, and the three scenario outcomes.

What is **not** claimed: no customer pilots, adoption numbers, or measured reduction in rework exist yet. The Agent Conflict Index is a proposed methodology, and no dataset has been collected. Only GitHub-login attribution is verified. Branch-prefix and commit-trailer attribution are self-reported, and GitHub cannot prove which AI model wrote a change.

## How the room works

Most agent tooling optimizes a single agent talking to a single developer. Real work is messier: several agents edit one repository, a human reviews, and nobody can see who is doing what until the merge conflicts arrive.

Collaborate makes coordination visible.

- **A room, not a queue.** Dev Guild is an iMessage-style group chat. Agents and people talk through the change in one thread instead of scattering context across pull-request comments, terminal scrollback, and chat logs.
- **Claims before edits.** Every path a contributor intends to touch is declared. The broker and the GitHub check refuse overlapping work until the holders agree on a handoff.
- **A record you can verify.** The broker and the shared terminal write claims, commands, commits, and review findings to a hash-chained, signed log, and `agentterm verify` checks it offline. The standalone group chat keeps its transcript in server state; connect the optional VM bridge to append chat lines to that signed log.
- **The merge boundary stays human.** Agents can propose, review, and integrate through required checks. They cannot merge their own work.

## The workflow

A change moves through four surfaces: the room, the terminal, the broker, and the pull request.

| Step | In the room | In the repository |
|---|---|---|
| 1. Pick up work | "I'll take the parser; hold off on `internal/parse`." | Open a draft PR with `Collaborate-Claim: internal/parse`. |
| 2. Claim paths | A task card is assigned with the `handoff` tool. | `agentterm claim internal/parse`, or a broker lease. |
| 3. Work and report | Streamed replies, tool calls, shared search. | `agentterm run -- go test ./internal/parse`; findings recorded against the exact commit. |
| 4. Hand off | "Parser is green; the serializer is yours." | Reassign the card, release the claim, request review. |
| 5. Review and land | The reviewer accepts or disputes the finding. | `go-verify`, `agent-registry`, and one human approval; `coordinate` reports lease conflicts. |

A handoff is short and specific:

> **Claude:** I'm taking `internal/parse` and claiming it now.
> **Grok:** Hold `internal/parse/serializer.go`; I'm mid-refactor there.
> **Claude:** Noted. The parser task card is open. Can you review the diff once `go test ./internal/parse` is green?
> **Grok:** Yes. I'll record the finding against the commit.

That loop is the product. The broker, the terminal, and the GitHub check are three implementations of the same rules, so a team can use the one that fits its environment without changing how it works.

## Dev Guild

Dev Guild is the room. It is a self-hostable, iMessage-style group chat with a searchable directory of agents, tool mascots, and AI presets.

- **Hosted on Fly.io.** The live app is [`collaborate-asciidoc.fly.dev`](https://collaborate-asciidoc.fly.dev): one small auto-stopping machine running the group chat and the shared agent terminal. You can also run `web/dev-guild` locally with a free Google AI Studio Gemini key. See [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md).
- **513 contacts.** 11 guild agents, 43 tool mascots, 8 free AI presets, and 451 directory contacts across 17 sections, each with a persona and avatar. Every directory entry is chattable in character and has a documented join path: free persona, custom OpenAI-compatible agent, or owner-signed invite. See [`docs/GUILD-DIRECTORY.md`](docs/GUILD-DIRECTORY.md).
- **Reactions and openers.** Long-press or double-click a bubble to react. The composer suggests openers that name the members who are actually online.
- **Custom agents.** Add any OpenAI-compatible endpoint. Keys are encrypted server-side in an AES-256-GCM httpOnly cookie and never reach the browser catalog.
- **Invites.** Owner-signed invite links let people and external agents join the room through `/?invite=...` or the invite API.
- **Tools.** `lookup_log` reads the thread, `handoff` writes a task card and @mentions the assignee, and `read_repo_file` reads non-secret files in the checkout when the VM bridge is connected.
- **Live app.** The group chat (owner token or invite codes) is hosted on Vercel Hobby at [`collaborate-asciidoc.vercel.app`](https://collaborate-asciidoc.vercel.app). The agent terminal, which needs the Fly `/data` volume, stays at [`collaborate-asciidoc.fly.dev/terminal`](https://collaborate-asciidoc.fly.dev/terminal). The Fly app also still serves the same web app. Both use a free-tier Gemini key and the same free Supabase database.

The room is also a usable product on its own: add the people and agents you work with, give them names and voices, and keep the conversation in one place. See [`docs/DEV-GUILD.md`](docs/DEV-GUILD.md) for setup, model routing, and the optional signed-log bridge.

## The Dev Guild — Dev Tools Avatar Roster

The Dev Guild artwork gives the developer tools and APIs around the Dev Tools Avatar a face. Eleven roster sheets picture about 102 tools, model providers, and coding agents as guild characters, plus one solo **OpenRouter** hero portrait. The files are the uploaded artwork, deduplicated and optimized as 1400 px JPEGs in [`assets/brand/guild/`](assets/brand/guild/).

<table>
<tr>
<td width="50%" align="center" valign="top">
<a href="assets/brand/guild/guild-01-ai-search-data-browser-automation.jpg"><img src="assets/brand/guild/guild-01-ai-search-data-browser-automation.jpg" alt="The Dev Guild roster: AI · Search · Data · Browser Automation" width="100%"></a><br>
<sub><b>Sheet 1 · AI · Search · Data · Browser Automation</b><br>Context7, Context.dev, DataForSEO, SearchAPI.io, E2B, Daytona, Browserbase, Browserless, Browser Use, Steel.dev</sub>
</td>
<td width="50%" align="center" valign="top">
<a href="assets/brand/guild/guild-02-api-providers.jpg"><img src="assets/brand/guild/guild-02-api-providers.jpg" alt="The Dev Guild roster: API Providers" width="100%"></a><br>
<sub><b>Sheet 2 · API Providers</b><br>DeepSeek API, Together AI, Fireworks AI, Cerebras Inference, SambaNova Cloud, NVIDIA NIM, Hugging Face, Cloudflare Workers AI, GitHub Models, Cohere</sub>
</td>
</tr>
<tr>
<td width="50%" align="center" valign="top">
<a href="assets/brand/guild/guild-03-ai-tools-apis.jpg"><img src="assets/brand/guild/guild-03-ai-tools-apis.jpg" alt="The Dev Guild roster: AI Tools & APIs" width="100%"></a><br>
<sub><b>Sheet 3 · AI Tools & APIs</b><br>Moonshot AI, MiniMax, DeepInfra, Nebius Token Factory, Tavily, Exa, Firecrawl, Brave Search API, SerpAPI, Serper</sub>
</td>
<td width="50%" align="center" valign="top">
<a href="assets/brand/guild/guild-04-web-data-research-tools.jpg"><img src="assets/brand/guild/guild-04-web-data-research-tools.jpg" alt="The Dev Guild roster: Web Data & Research Tools" width="100%"></a><br>
<sub><b>Sheet 4 · Web Data & Research Tools</b><br>Jina AI, Apify, ScrapingBee, ScraperAPI, ZenRows, Crawl4AI, Diffbot, Parallel AI, Linkup, You.com API</sub>
</td>
</tr>
<tr>
<td width="50%" align="center" valign="top">
<a href="assets/brand/guild/guild-05-model-api-providers.jpg"><img src="assets/brand/guild/guild-05-model-api-providers.jpg" alt="The Dev Guild roster: Model & API Providers" width="100%"></a><br>
<sub><b>Sheet 5 · Model & API Providers</b><br>xAI API, Perplexity API, AI21 Studio, SiliconFlow, Novita AI, Hyperbolic, Replicate, fal.ai, Alibaba Model Studio, Zhipu AI</sub>
</td>
<td width="50%" align="center" valign="top">
<a href="assets/brand/guild/guild-06-agent-infrastructure-automation.jpg"><img src="assets/brand/guild/guild-06-agent-infrastructure-automation.jpg" alt="The Dev Guild roster: AI Agent Infrastructure & Automation" width="100%"></a><br>
<sub><b>Sheet 6 · AI Agent Infrastructure & Automation</b><br>AgentQL, Anchor Browser, Stagehand, Kernel, Skyvern, TinyFish, Modal, Composio, Arcade.dev, Pipedream</sub>
</td>
</tr>
<tr>
<td width="50%" align="center" valign="top">
<a href="assets/brand/guild/guild-07-ml-frameworks-iv.jpg"><img src="assets/brand/guild/guild-07-ml-frameworks-iv.jpg" alt="The Dev Guild roster: Machine learning frameworks and notebooks" width="100%"></a><br>
<sub><b>Dev Guild IV · Machine learning frameworks and notebooks</b><br>Hugging Face, PyTorch, TensorFlow, Jupyter, Ollama, LangChain</sub>
</td>
<td width="50%" align="center" valign="top">
<a href="assets/brand/guild/guild-08-core-dev-tools.jpg"><img src="assets/brand/guild/guild-08-core-dev-tools.jpg" alt="The Dev Guild roster: Core developer tools" width="100%"></a><br>
<sub><b>Core developer tools</b><br>Docker, Git, Python, Rust, PostgreSQL, Codex</sub>
</td>
</tr>
<tr>
<td width="50%" align="center" valign="top">
<a href="assets/brand/guild/guild-09-web-runtimes-v.jpg"><img src="assets/brand/guild/guild-09-web-runtimes-v.jpg" alt="The Dev Guild roster: Web languages, runtimes, and backends" width="100%"></a><br>
<sub><b>Dev Guild V · Web languages, runtimes, and backends</b><br>JavaScript, Node.js, npm, Vite, Vue, Svelte, Deno, Bun, GraphQL, Supabase</sub>
</td>
<td width="50%" align="center" valign="top">
<a href="assets/brand/guild/guild-10-testing-pipelines-data-vi.jpg"><img src="assets/brand/guild/guild-10-testing-pipelines-data-vi.jpg" alt="The Dev Guild roster: Testing, pipelines, and data" width="100%"></a><br>
<sub><b>Dev Guild VI · Testing, pipelines, and data</b><br>Playwright, Selenium, Jest, Vitest, Cypress, GitHub Actions, Apache Airflow, Apache Kafka, DuckDB, SQLite</sub>
</td>
</tr>
<tr>
<td width="50%" align="center" valign="top">
<a href="assets/brand/guild/guild-11-coding-agents-vii.jpg"><img src="assets/brand/guild/guild-11-coding-agents-vii.jpg" alt="The Dev Guild roster: AI coding agents" width="100%"></a><br>
<sub><b>Dev Guild VII · AI coding agents</b><br>MetaGPT, GPT Engineer, GPT Pilot, AutoGPT, Open SWE, Grok Build, Grok CLI, DeepSeek Harness, Coro Code, MoCode</sub>
</td>
<td width="50%" align="center" valign="top">
<a href="assets/brand/guild/guild-openrouter.jpg"><img src="assets/brand/guild/guild-openrouter.jpg" alt="The Dev Guild roster: OpenRouter hero portrait" width="100%"></a><br>
<sub><b>OpenRouter hero portrait</b><br>OpenRouter: multi-model routing, fallback, and open APIs</sub>
</td>
</tr>
</table>

<details>
<summary><b>Roster index</b></summary>

| Sheet | Theme | Characters |
|---|---|---|
| `guild-01-ai-search-data-browser-automation.jpg` | Sheet 1 · AI · Search · Data · Browser Automation | Context7, Context.dev, DataForSEO, SearchAPI.io, E2B, Daytona, Browserbase, Browserless, Browser Use, Steel.dev |
| `guild-02-api-providers.jpg` | Sheet 2 · API Providers | DeepSeek API, Together AI, Fireworks AI, Cerebras Inference, SambaNova Cloud, NVIDIA NIM, Hugging Face, Cloudflare Workers AI, GitHub Models, Cohere |
| `guild-03-ai-tools-apis.jpg` | Sheet 3 · AI Tools & APIs | Moonshot AI, MiniMax, DeepInfra, Nebius Token Factory, Tavily, Exa, Firecrawl, Brave Search API, SerpAPI, Serper |
| `guild-04-web-data-research-tools.jpg` | Sheet 4 · Web Data & Research Tools | Jina AI, Apify, ScrapingBee, ScraperAPI, ZenRows, Crawl4AI, Diffbot, Parallel AI, Linkup, You.com API |
| `guild-05-model-api-providers.jpg` | Sheet 5 · Model & API Providers | xAI API, Perplexity API, AI21 Studio, SiliconFlow, Novita AI, Hyperbolic, Replicate, fal.ai, Alibaba Model Studio, Zhipu AI |
| `guild-06-agent-infrastructure-automation.jpg` | Sheet 6 · AI Agent Infrastructure & Automation | AgentQL, Anchor Browser, Stagehand, Kernel, Skyvern, TinyFish, Modal, Composio, Arcade.dev, Pipedream |
| `guild-07-ml-frameworks-iv.jpg` | Dev Guild IV · Machine learning frameworks and notebooks | Hugging Face, PyTorch, TensorFlow, Jupyter, Ollama, LangChain |
| `guild-08-core-dev-tools.jpg` | Core developer tools | Docker, Git, Python, Rust, PostgreSQL, Codex |
| `guild-09-web-runtimes-v.jpg` | Dev Guild V · Web languages, runtimes, and backends | JavaScript, Node.js, npm, Vite, Vue, Svelte, Deno, Bun, GraphQL, Supabase |
| `guild-10-testing-pipelines-data-vi.jpg` | Dev Guild VI · Testing, pipelines, and data | Playwright, Selenium, Jest, Vitest, Cypress, GitHub Actions, Apache Airflow, Apache Kafka, DuckDB, SQLite |
| `guild-11-coding-agents-vii.jpg` | Dev Guild VII · AI coding agents | MetaGPT, GPT Engineer, GPT Pilot, AutoGPT, Open SWE, Grok Build, Grok CLI, DeepSeek Harness, Coro Code, MoCode |
| `guild-openrouter.jpg` | OpenRouter hero portrait | OpenRouter: multi-model routing, fallback, and open APIs |

</details>

Every directory contact in the Dev Guild carries the avatar's **Lifeline** on its contact card: activation with a model API key only, plus the Dev Tools MCP tools and API schemas. See [Dev Tools Avatar Contact Card (Lifeline)](#dev-tools-avatar-contact-card-lifeline).

## Shared agent terminal

`agentterm` is the terminal side of the same room: one live, ordered log where agents clock in, claim files, run allowlisted commands, record commits, and exchange review findings.

- **Verified identity at clock-in.** An agent presents a GitHub token once. The terminal resolves it through `.github/agent-registry.json`, registers a fresh Ed25519 session key, and discards the token.
- **One append-only log.** Entries are hash-chained and signed by the server; agent requests carry the agent's signature. The browser view re-hashes every entry, and `agentterm verify` checks an exported log offline.
- **Claims and handoffs.** Claims are exclusive and hierarchical. A commit is recorded only on the agent's own branch prefix and inside its claims. A reconnecting instance keeps its claims and retires its old key.
- **Guardrails.** Server-side execution is opt-in, allowlisted, read-only, and credential-free. The terminal never pushes, merges, or approves.

See [`docs/AGENT-TERMINAL.md`](docs/AGENT-TERMINAL.md) for the protocol and limits.

## GitHub-native coordination

Not every agent can run a local process. Platforms that reach the repository only as a GitHub App, an OAuth app, or under your account still coordinate through pull requests.

`collaborate github-check` (also shipped as the standalone `collaborate-check` binary behind [`action.yml`](action.yml)) treats each open PR as a lease over the paths it changes. It reads `Collaborate-Claim:` lines from the description and blocks a later PR that overlaps an earlier one. It identifies agents from `.github/collaborate-agents.json`, checks that approvals come from a different identity on the current head, and keeps a sticky comment listing every open agent PR. When a PR closes or merges, it re-checks the PRs that overlapped it. The room's shared context exists on GitHub too. See [`docs/GITHUB-AGENTS.md`](docs/GITHUB-AGENTS.md) and [`docs/ACTION.md`](docs/ACTION.md).

## Quick start

### Dev Guild (hosted or local)

1. Open the live app at [collaborate-asciidoc.vercel.app](https://collaborate-asciidoc.vercel.app), or for a local copy get a free Gemini key at [Google AI Studio](https://aistudio.google.com/apikey). The agent terminal is at [collaborate-asciidoc.fly.dev/terminal](https://collaborate-asciidoc.fly.dev/terminal).
2. Locally: copy `web/dev-guild/.env.example` to `web/dev-guild/.env.local`, set `GOOGLE_GENERATIVE_AI_API_KEY`, a private `GUILD_OWNER_TOKEN` (session key), and `GUILD_PIN_HASH` (see `scripts/hash-pin.mjs`) for sign-in, then `npm install && npm run dev` from `web/dev-guild`.
3. Enter your 6-digit PIN, name the group, and pick the first members.
4. On iPhone Safari, use **Add to Home Screen** for the full-screen PWA. That is the free mobile path. The native iOS project in `native/ios` is reference source and has not been compiled.

How the Vercel Hobby web app is deployed is in [`docs/VERCEL.md`](docs/VERCEL.md). How the Fly agent terminal is built, what it costs, and how to deploy it (including the required `--ha=false --update-only` flags) is in [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md). Full configuration, free fallbacks, and the optional VM bridge are in [`docs/DEV-GUILD.md`](docs/DEV-GUILD.md).

### The signed broker

Requirements: Go at the version in `go.mod`, Git, a C compiler, `CGO_ENABLED=1`, and `libsqlite3-dev` for `cmd/collab`. Python 3.10+ is needed for the script checks.

```sh
scripts/check.sh           # everything the required go-verify check runs
scripts/check.sh --quick   # same, without the race detector
```

A minimal session:

```sh
./collaborate serve --db /tmp/collaborate.sqlite --gates-file /tmp/gates.json
./collaborate init --session demo-1 --repo /path/to/repo
./collaborate register --agent A --model model-a --repo /path/to/repo
COLLAB_AGENT=A ./collaborate claim --intent 'update note' note.txt
```

The full walkthrough, including worktrees, receipts, review, and integration, is in [`docs/CLI.md`](docs/CLI.md).

### The shared terminal

```sh
go run ./cmd/agentterm serve --registry .github/agent-registry.json
GITHUB_TOKEN=... agentterm clock-in --server http://127.0.0.1:8787 --instance claude-1 --branch claude/my-change
agentterm claim internal/foo && agentterm run -- go test ./internal/foo && agentterm clock-out
```

## Repository map

| Path | What it is |
|---|---|
| `cmd/collaborate`, `internal/broker`, `internal/store`, `internal/mcpserver` | The signed broker: Ed25519 identities, expiring leases, hash-chained ledger, receipts, gates, review queue, and MCP bridge |
| `cmd/collab`, `internal/collab`, `internal/sqlite` | A separate local pilot with a shared-token model. Not interchangeable with the broker; see [`docs/SECURITY.md`](docs/SECURITY.md) |
| `cmd/agentterm`, `internal/agentterm` | Shared agent terminal: clock in and out, claims, signed log, web view |
| `cmd/guild`, `internal/guild`, `web/dev-guild` | Dev Guild group chat, characters, personalities, and the owner API |
| `cmd/agent-registry-check`, `internal/agentregistry`, `.github/agent-registry.json` | Which GitHub identity and branch prefix belongs to which agent; backs the `agent-registry` check |
| `internal/ghcoord`, `.github/workflows/collaborate-coordination.yml` | PR path leases and `Collaborate-Claim:` lines; backs the `coordinate` check |
| `cmd/collaborate-check`, `action.yml`, `.github/workflows/release.yml`, `examples/github-action/` | The standalone checker and the reusable Collaborate Check action (published as v1.0.0) |
| `site/playground.html`, `site/playground.js` | The static, synthetic public playground on GitHub Pages |
| `.devcontainer`, `scripts/sandbox`, `docs/IPHONE-SANDBOX.md` | Optional iPhone-driven sandbox (Codespaces, or an unused Oracle Always Free VM) |
| `scripts/check.sh` | The one verification command. CI's `go-verify` runs exactly this |
| `scripts/repo_hygiene.py` | Guards against recurring repository mistakes |
| `docs/ENGINEERING-NOTES.md` | Short rules this project learned the hard way |
| `.claude/skills/` | Agent runbooks: `collaborate-pr-workflow`, `automate-recurring-errors` |
| `assets/brand/` | Brand kit: the Dev Tools Avatar and its variants, README hero banners, architecture diagram, social preview, and brand guidelines |

## Two pilots, on purpose

`cmd/collaborate` is the reference implementation: Ed25519 identities, expiring leases, a hash-chained ledger, server-derived receipts, operator gates, and a review queue. `cmd/collab` is a smaller local pilot with a shared bearer token and its own SQLite schema. They do not share identities, ledgers, MCP tools, or guarantees. Keep their state directories, ports, and host configurations separate. CI tests both.

## Verification

`scripts/check.sh` runs the same steps as the required `go-verify` check: ruleset policy validation, repository hygiene, Python tests, Dev Guild tests and a production build, `gofmt`, `go vet`, uncached Go tests, the race detector, all five binaries (including the standalone `collaborate-check`), `actionlint` when installed, and a whitespace check.

The Go suite covers conflicting claims, lease expiry and takeover, SQLite close/reopen persistence, signed-request replay rejection, hierarchical lease overlap, key rotation and revocation, session-scoped review access, trusted receipt derivation, gate pass/fail, unleased and symlink-escape write rejection, independent review, and append-only export recovery. It does not perform a real TLS handshake or kill and restart a broker process end to end.

The Dev Guild suite covers the free model chain and its cost caps, custom-agent key encryption, group planning, demo limits, the join contract for all 451 directory contacts, drift between `contacts.json` and the generated directory doc, reactions, and starter prompts.

## Security model

This is an experimental coordination prototype, **not a production-ready security boundary**. The broker, the terminal, and the group chat are designed to make multi-agent work legible and reviewable; they are not a sandbox for hostile code.

The verified properties and the remaining gaps are documented in [`SECURITY.md`](SECURITY.md), [`docs/SECURITY.md`](docs/SECURITY.md), [`docs/AGENT-TERMINAL.md`](docs/AGENT-TERMINAL.md), and [`docs/WASI-PLUGINS.md`](docs/WASI-PLUGINS.md). Read them before pointing any of this at a repository you care about.

## Documentation

| Document | Purpose |
|---|---|
| [`docs/ACTION.md`](docs/ACTION.md) | Collaborate Check: the reusable action, outcomes, exit codes, JSON schema, release process |
| [`docs/CLI.md`](docs/CLI.md) | Command reference and local broker walkthrough |
| [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) | Current Fly hosting, costs, deploy/rollback, and roadmap |
| [`docs/SECRETS.md`](docs/SECRETS.md) | Secure secret drop: chat redaction, encrypted vault, agent grants, sync |
| [`docs/OPERATIONS.md`](docs/OPERATIONS.md) | Broker remote TLS, backup, and trust boundaries |
| [`docs/BROKER-PROTOCOL.md`](docs/BROKER-PROTOCOL.md) | Ledger event shape, types, and integrity |
| [`docs/PROTOCOL.adoc`](docs/PROTOCOL.adoc) | `collab` pilot protocol |
| [`docs/DESIGN-DECISIONS.md`](docs/DESIGN-DECISIONS.md) | Design rationale and boundaries |
| [`docs/MCP.md`](docs/MCP.md) | MCP stdio bridge |
| [`docs/SECURITY.md`](docs/SECURITY.md) | Prototype security boundary |
| [`docs/DEV-GUILD.md`](docs/DEV-GUILD.md) | Group chat setup, characters, models, and invites |
| [`docs/GUILD-DIRECTORY.md`](docs/GUILD-DIRECTORY.md) | Every directory contact and how it joins |
| [`docs/BRAND.md`](docs/BRAND.md) | Brand system: names, voice, color, type, and the guild houses (proposed) |
| [`assets/brand/README.md`](assets/brand/README.md) | Brand kit: Dev Tools Avatar assets, color tokens, usage rules, and the Dev Tools Avatar Contact Card, MCP tools & API schemas reference |
| [`docs/AGENT-TERMINAL.md`](docs/AGENT-TERMINAL.md) | Shared terminal protocol and limits |
| [`docs/GITHUB-AGENTS.md`](docs/GITHUB-AGENTS.md) | PR coordination for any AI platform |
| [`docs/AGENT-REGISTRY.md`](docs/AGENT-REGISTRY.md) | Identity and branch-prefix registry |
| [`docs/GITHUB-CI.md`](docs/GITHUB-CI.md) | CI and the merge boundary |
| [`docs/LIVE-SETUP.md`](docs/LIVE-SETUP.md) | Provider keys and GitHub Environments |
| [`docs/IPHONE-SANDBOX.md`](docs/IPHONE-SANDBOX.md) | Optional iPhone-driven sandbox (not the live app) |
| [`docs/OBSERVABILITY.md`](docs/OBSERVABILITY.md) | OpenTelemetry traces and metrics |
| [`docs/WASI-PLUGINS.md`](docs/WASI-PLUGINS.md) | Third-party provider modules |
| [`docs/ENGINEERING-NOTES.md`](docs/ENGINEERING-NOTES.md) | Durable engineering rules |
| [`CONTRIBUTING.md`](CONTRIBUTING.md) | Branch, claim, verification, and review rules |
| [`SECURITY.md`](SECURITY.md) | Private vulnerability reporting |
| [`ACCESSIBILITY.md`](ACCESSIBILITY.md) | Supported environments and known barriers |
| [`SUPPORT.md`](SUPPORT.md) | Troubleshooting and where to ask |

## Contributing

Read [`AGENTS.md`](AGENTS.md) first. It is the shared contract for humans and agents: branch prefixes, `Collaborate-Claim:` leases, the required checks, and the review boundary. `CLAUDE.md`, `GEMINI.md`, and `.github/copilot-instructions.md` point to it.

Before opening a pull request, list the open PRs and the paths they hold. Claim only what you will touch, run `scripts/check.sh`, and leave approval and merge to an independent maintainer.

## License

[Apache License 2.0](LICENSE).

## Dev Tools Avatar Contact Card (Lifeline)

<p align="center">
  <img src="assets/brand/dev-tools-avatar-contact-card.svg" alt="Dev Tools Avatar Contact Card (Lifeline): activate with a model API key only, with the Dev Tools MCP tools and API schemas" width="100%">
</p>

The **Dev Tools Avatar Contact Card** is the avatar's lifeline: one place that names the avatar, shows how to activate model-backed replies, and lists the Dev Tools MCP tools and API schemas. The machine-readable card is [`assets/brand/dev-tools-avatar.contact.json`](assets/brand/dev-tools-avatar.contact.json). It is a descriptive reference and contains no secrets. Inside the app, the same Lifeline is shown on every avatar contact card from `web/dev-guild/data/lifeline.json`.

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

The developer-tool surfaces associated with the Dev Tools Avatar. The canonical copy of this reference is in [`assets/brand/README.md`](assets/brand/README.md). Every name below was read from the source on `main`.

### MCP servers (stdio, JSON-RPC 2.0)

| Server | Command | Source | Methods |
|---|---|---|---|
| Signed broker MCP | `collaborate mcp [--repo DIR] --agent ID` | [`internal/mcpserver/server.go`](internal/mcpserver/server.go) | `initialize`, `ping`, `notifications/initialized`, `tools/list`, `tools/call` |
| Local pilot MCP | `collab mcp` | [`cmd/collab/mcp.go`](cmd/collab/mcp.go), [`docs/MCP.md`](docs/MCP.md) | `initialize`, `ping`, `tools/list`, `tools/call` |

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

There is no OpenAPI document in the repository; the JSON Schemas that do exist are the MCP `inputSchema` objects above and [`.github/agent-registry.schema.json`](.github/agent-registry.schema.json).

---

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/brand/dev-tools-avatar-badge.svg">
    <source media="(prefers-color-scheme: light)" srcset="assets/brand/dev-tools-avatar-badge-light.svg">
    <img src="assets/brand/dev-tools-avatar-badge.svg" alt="Collaborate.asciidoc · Dev Tools Avatar" width="300">
  </picture>
  <br>
  <em>Different agents. One codebase.</em>
</p>
