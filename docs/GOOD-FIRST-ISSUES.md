# Good first issues

Start here if you want to contribute a small, reviewable pull request to **Ping-Pong** (`DeontewattsV1/Collaborate.asciidoc`). Read [`AGENTS.md`](../AGENTS.md) and [`docs/ENGINEERING-NOTES.md`](ENGINEERING-NOTES.md) first, branch from `origin/main`, include `Collaborate-Claim:` lines in your PR description, and run `scripts/check.sh`.

## Ready-to-pick starter tasks

1. **Add edge-case tests for hierarchical path claims**
   - Scope: `web/dev-guild/lib/workflow.test.js`
   - Goal: Cover trailing slashes, `./` prefixes, mixed case, and sibling prefixes (such as `src/auth` vs `src/authz/login.js`).
   - Verify: `cd web/dev-guild && npm test`

2. **Document non-Go `collaborate-check` exit codes in examples**
   - Scope: `examples/github-action/coordinate.yml`, `docs/ACTION.md`
   - Goal: Keep comments aligned with `cmd/collaborate-check` exit codes (`0` `PASS`, `1` `BLOCKED`, `2` `ERROR`, `3` `INDETERMINATE`).
   - Verify: `python3 -m unittest tests/test_action.py tests/test_docs_links.py`

3. **Expand `scripts/repo_hygiene.py` fixtures**
   - Scope: `scripts/test_repo_hygiene.py`
   - Goal: Add fixtures for additional pasted shell snippets, nested workflow directories, and non-YAML workflow files.
   - Verify: `python3 -m unittest scripts/test_repo_hygiene.py`

4. **Improve playground keyboard navigation and contrast notes**
   - Scope: `site/playground.html`, `site/playground.js`, `tests/test_playground.py`
   - Goal: Ensure arrow-key stepping and focus states stay clear on mobile and desktop viewports while preserving the `connect-src 'none'` guarantee.
   - Verify: `python3 -m unittest tests/test_playground.py && node --test tests/playground.test.mjs`

5. **Add consumer integration tests for verified vs saved integrations**
   - Scope: `web/dev-guild/lib/integrations.test.js`
   - Goal: Ensure every unauthenticated catalog selection explicitly reports `verified: false` and never claims live OAuth authorization.
   - Verify: `cd web/dev-guild && npm test`
