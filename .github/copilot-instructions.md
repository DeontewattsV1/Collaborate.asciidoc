# Copilot instructions for Collaborate.asciidoc

<p align="center"><img src="../assets/brand/dev-tools-avatar.svg" alt="Dev Tools Avatar" width="72" height="72"></p>

Follow [AGENTS.md](../AGENTS.md), the single instruction file shared by all agents. It contains the repository map, safety rules, and workflow.

- Before every push, verify with `scripts/check.sh`. It is exactly what the required `go-verify` check runs.
- Read [docs/ENGINEERING-NOTES.md](../docs/ENGINEERING-NOTES.md) before a non-trivial change.
- Work on a `copilot/` branch. Open a draft PR with `Collaborate-Claim:` lines, and never merge your own PR.
