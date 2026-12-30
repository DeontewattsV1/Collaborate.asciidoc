#!/usr/bin/env python3
"""30-second local conflict + handoff demonstration using cmd/collaborate-check.

Compiles ./cmd/collaborate-check with CGO_ENABLED=0 into a temporary directory,
starts a loopback mock GitHub REST API server, and runs a 4-step coordination
walkthrough (PASS -> BLOCKED -> narrowed PASS -> merged handoff reconciled PASS).

Usage:
  python3 scripts/demo_conflict_handoff.py
  python3 scripts/demo_conflict_handoff.py --json
"""
from __future__ import annotations

import argparse
import base64
import json
import os
import subprocess
import sys
import tempfile
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

ROOT = Path(__file__).resolve().parents[1]
REPO = "acme/ping-pong-demo"
TOKEN = "demo-local-token"
EXAMPLE_REGISTRY = ROOT / "examples" / "github-action" / "collaborate-agents.json"


class MockGitHubState:
    def __init__(self, registry_bytes: bytes) -> None:
        self.lock = threading.Lock()
        self.registry_bytes = registry_bytes
        self.pulls: dict[int, dict] = {}
        self.files: dict[int, list[dict]] = {}
        self.commits: dict[int, list[dict]] = {}
        self.reviews: dict[int, list[dict]] = {}
        self.comments: dict[int, list[dict]] = {}
        self.next_comment_id = 100

    def add_pull(
        self,
        number: int,
        author: str,
        branch: str,
        head_sha: str,
        created_at: str,
        title: str,
        body: str,
        files: list[str],
    ) -> None:
        with self.lock:
            self.pulls[number] = {
                "number": number,
                "title": title,
                "body": body,
                "html_url": f"https://github.com/{REPO}/pull/{number}",
                "draft": False,
                "state": "open",
                "merged": False,
                "merged_at": None,
                "created_at": created_at,
                "user": {"login": author},
                "head": {"ref": branch, "sha": head_sha},
                "base": {"ref": "main"},
            }
            self.files[number] = [{"filename": f} for f in files]
            self.commits[number] = [{"commit": {"message": f"{title}\n"}}]
            self.reviews.setdefault(number, [])
            self.comments.setdefault(number, [])


def make_handler(state: MockGitHubState):
    prefix = f"/repos/{REPO}"

    class Handler(BaseHTTPRequestHandler):
        def log_message(self, format: str, *args) -> None:
            return

        def _send_json(self, code: int, payload: object) -> None:
            data = json.dumps(payload).encode("utf-8")
            self.send_response(code)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)

        def do_GET(self) -> None:
            if self.headers.get("Authorization") != f"Bearer {TOKEN}":
                self._send_json(401, {"message": "unauthorized"})
                return
            parsed = urlparse(self.path)
            path = parsed.path
            if not path.startswith(prefix):
                self._send_json(404, {"message": "not found"})
                return
            rel = path[len(prefix) :]
            with state.lock:
                if rel == "/contents/.github/collaborate-agents.json":
                    ref = parse_qs(parsed.query).get("ref", [""])[0]
                    if ref != "main":
                        self._send_json(404, {"message": "ref not found"})
                        return
                    self._send_json(
                        200,
                        {
                            "type": "file",
                            "encoding": "base64",
                            "content": base64.b64encode(state.registry_bytes).decode("ascii"),
                        },
                    )
                    return
                if rel == "/pulls":
                    open_pulls = [p for p in state.pulls.values() if p["state"] == "open"]
                    open_pulls.sort(key=lambda p: (p["created_at"], p["number"]))
                    self._send_json(200, open_pulls)
                    return
                parts = [p for p in rel.split("/") if p]
                if len(parts) >= 2 and parts[0] == "pulls" and parts[1].isdigit():
                    num = int(parts[1])
                    if num not in state.pulls:
                        self._send_json(404, {"message": "pull not found"})
                        return
                    if len(parts) == 2:
                        self._send_json(200, state.pulls[num])
                        return
                    if len(parts) == 3 and parts[2] == "files":
                        self._send_json(200, state.files.get(num, []))
                        return
                    if len(parts) == 3 and parts[2] == "commits":
                        self._send_json(200, state.commits.get(num, []))
                        return
                    if len(parts) == 3 and parts[2] == "reviews":
                        self._send_json(200, state.reviews.get(num, []))
                        return
                if len(parts) == 3 and parts[0] == "issues" and parts[1].isdigit() and parts[2] == "comments":
                    num = int(parts[1])
                    self._send_json(200, state.comments.get(num, []))
                    return
            self._send_json(404, {"message": "not found"})

        def do_POST(self) -> None:
            if self.headers.get("Authorization") != f"Bearer {TOKEN}":
                self._send_json(401, {"message": "unauthorized"})
                return
            length = int(self.headers.get("Content-Length", "0") or "0")
            body = json.loads(self.rfile.read(length).decode("utf-8") or "{}")
            path = urlparse(self.path).path
            rel = path[len(prefix) :] if path.startswith(prefix) else ""
            parts = [p for p in rel.split("/") if p]
            with state.lock:
                if len(parts) == 3 and parts[0] == "issues" and parts[1].isdigit() and parts[2] == "comments":
                    num = int(parts[1])
                    cid = state.next_comment_id
                    state.next_comment_id += 1
                    cm = {
                        "id": cid,
                        "body": body.get("body", ""),
                        "user": {"login": "github-actions[bot]"},
                    }
                    state.comments.setdefault(num, []).append(cm)
                    self._send_json(201, cm)
                    return
            self._send_json(404, {"message": "not found"})

        def do_PATCH(self) -> None:
            if self.headers.get("Authorization") != f"Bearer {TOKEN}":
                self._send_json(401, {"message": "unauthorized"})
                return
            length = int(self.headers.get("Content-Length", "0") or "0")
            body = json.loads(self.rfile.read(length).decode("utf-8") or "{}")
            path = urlparse(self.path).path
            rel = path[len(prefix) :] if path.startswith(prefix) else ""
            parts = [p for p in rel.split("/") if p]
            with state.lock:
                if len(parts) == 3 and parts[0] == "issues" and parts[1] == "comments" and parts[2].isdigit():
                    cid = int(parts[2])
                    for comments in state.comments.values():
                        for cm in comments:
                            if cm["id"] == cid:
                                cm["body"] = body.get("body", "")
                                self._send_json(200, cm)
                                return
            self._send_json(404, {"message": "not found"})

    return Handler


def clean_subprocess_env() -> dict[str, str]:
    env = {
        k: v
        for k, v in os.environ.items()
        if k.upper() not in {"HTTP_PROXY", "HTTPS_PROXY", "ALL_PROXY", "NO_PROXY"}
    }
    env["GITHUB_TOKEN"] = TOKEN
    env["GITHUB_REPOSITORY"] = REPO
    return env


def run_check(
    binary: Path,
    api_url: str,
    cwd: Path,
    pr: int,
    head_sha: str,
    *,
    reconcile: bool = False,
    comment: bool = True,
) -> tuple[int, dict]:
    cmd = [
        str(binary),
        "--repo",
        REPO,
        "--pr",
        str(pr),
        "--head-sha",
        head_sha,
        "--registry",
        ".github/collaborate-agents.json",
        "--registry-ref",
        "main",
        "--api-url",
        api_url,
        "--json",
    ]
    if comment:
        cmd.append("--comment")
    if reconcile:
        cmd.append("--reconcile")
    proc = subprocess.run(
        cmd,
        cwd=cwd,
        env=clean_subprocess_env(),
        capture_output=True,
        text=True,
        check=False,
    )
    report = json.loads(proc.stdout)
    return proc.returncode, report


def run_demo() -> dict:
    started = time.monotonic()
    registry_bytes = EXAMPLE_REGISTRY.read_bytes()
    state = MockGitHubState(registry_bytes)
    server = ThreadingHTTPServer(("127.0.0.1", 0), make_handler(state))
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()

    try:
        api_url = f"http://127.0.0.1:{server.server_port}"
        with tempfile.TemporaryDirectory() as build_dir, tempfile.TemporaryDirectory() as empty_cwd:
            ext = ".exe" if os.name == "nt" else ""
            binary = Path(build_dir) / f"collaborate-check{ext}"
            build_env = os.environ.copy()
            build_env["CGO_ENABLED"] = "0"
            build_env["GOFLAGS"] = "-mod=readonly"
            subprocess.run(
                [
                    "go",
                    "build",
                    "-trimpath",
                    "-buildvcs=false",
                    "-o",
                    str(binary),
                    "./cmd/collaborate-check",
                ],
                cwd=ROOT,
                env=build_env,
                check=True,
                capture_output=True,
                text=True,
            )

            cwd = Path(empty_cwd)
            sha_claude = "a" * 40
            sha_codex = "b" * 40
            sha_copilot = "c" * 40

            # Step 1: Claude claims src/auth -> PASS
            state.add_pull(
                24,
                "claude[bot]",
                "claude/auth",
                sha_claude,
                "2026-12-01T10:00:00Z",
                "feat(auth): refresh session tokens",
                "Collaborate-Claim: src/auth\n",
                ["src/auth/session.ts"],
            )
            rc1, rep1 = run_check(binary, api_url, cwd, 24, sha_claude)

            # Step 2: Codex opens overlapping PR #27 -> BLOCKED
            state.add_pull(
                27,
                "chatgpt-codex-connector[bot]",
                "codex/login",
                sha_codex,
                "2026-12-01T10:05:00Z",
                "feat(ui): login form and session check",
                "Collaborate-Claim: src/ui/login.tsx\n",
                ["src/ui/login.tsx", "src/auth/session.ts"],
            )
            rc2, rep2 = run_check(binary, api_url, cwd, 27, sha_codex)

            # Step 3: Codex narrows PR #27 to src/ui/login.tsx -> PASS
            sha_codex_narrowed = "d" * 40
            with state.lock:
                state.pulls[27]["head"]["sha"] = sha_codex_narrowed
                state.files[27] = [{"filename": "src/ui/login.tsx"}]
            rc3, rep3 = run_check(binary, api_url, cwd, 27, sha_codex_narrowed)

            # Step 4: Copilot waits on src/auth/session.ts; Claude merges PR #24 -> reconciled PASS
            state.add_pull(
                28,
                "copilot-swe-agent[bot]",
                "copilot/session-hardening",
                sha_copilot,
                "2026-12-01T10:10:00Z",
                "fix(auth): rotate session secret",
                "Collaborate-Claim: src/auth/session.ts\n",
                ["src/auth/session.ts"],
            )
            with state.lock:
                state.pulls[24]["state"] = "closed"
                state.pulls[24]["merged"] = True
                state.pulls[24]["merged_at"] = "2026-12-01T10:15:00Z"
            rc4, rep4 = run_check(binary, api_url, cwd, 24, sha_claude, reconcile=True)

            steps = [
                {
                    "step": 1,
                    "title": "Claude opens PR #24 claiming src/auth",
                    "pr": 24,
                    "agent": rep1["pr"]["attribution"]["agent_id"],
                    "exit_code": rc1,
                    "outcome": rep1["outcome"],
                    "blocking_conflict_count": rep1["blocking_conflict_count"],
                },
                {
                    "step": 2,
                    "title": "Codex opens PR #27 overlapping src/auth/session.ts",
                    "pr": 27,
                    "agent": rep2["pr"]["attribution"]["agent_id"],
                    "exit_code": rc2,
                    "outcome": rep2["outcome"],
                    "blocking_conflict_count": rep2["blocking_conflict_count"],
                    "holder": rep2["conflicts"][0]["holder"] if rep2["conflicts"] else None,
                    "conflicting_paths": rep2["conflicts"][0]["paths"] if rep2["conflicts"] else [],
                },
                {
                    "step": 3,
                    "title": "Codex narrows PR #27 to src/ui/login.tsx",
                    "pr": 27,
                    "agent": rep3["pr"]["attribution"]["agent_id"],
                    "exit_code": rc3,
                    "outcome": rep3["outcome"],
                    "blocking_conflict_count": rep3["blocking_conflict_count"],
                },
                {
                    "step": 4,
                    "title": "PR #24 merges and reconciles Copilot PR #28 handoff",
                    "pr": 24,
                    "agent": rep4["pr"]["attribution"]["agent_id"],
                    "exit_code": rc4,
                    "outcome": rep4["outcome"],
                    "pr_state": rep4["pr_state"],
                    "lease_held": rep4["lease_held"],
                    "reconciled": rep4["reconciled"],
                },
            ]

            return {
                "repository": REPO,
                "binary_built_cgo_disabled": True,
                "hermetic_empty_cwd": True,
                "elapsed_seconds": round(time.monotonic() - started, 3),
                "steps": steps,
            }
    finally:
        server.shutdown()
        server.server_close()


def validate_summary(summary: dict) -> None:
    s1, s2, s3, s4 = summary["steps"]
    assert s1["exit_code"] == 0 and s1["outcome"] == "PASS", s1
    assert s2["exit_code"] == 1 and s2["outcome"] == "BLOCKED", s2
    assert s2["holder"] == 24 and s2["conflicting_paths"] == ["src/auth/session.ts"], s2
    assert s3["exit_code"] == 0 and s3["outcome"] == "PASS", s3
    assert s4["exit_code"] == 0 and s4["outcome"] == "PASS", s4
    assert s4["pr_state"] == "merged" and s4["lease_held"] is False, s4
    assert any(r["number"] == 28 and r["outcome"] == "PASS" for r in s4["reconciled"]), s4


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Run the 30-second Ping-Pong conflict + handoff demo.")
    parser.add_argument("--json", action="store_true", help="Print structured JSON summary.")
    args = parser.parse_args(argv)

    summary = run_demo()
    validate_summary(summary)

    if args.json:
        print(json.dumps(summary, indent=2))
        return 0

    print("Ping-Pong 30-Second Conflict + Handoff Demo")
    print(f"Repo: {summary['repository']} (standalone CGO_ENABLED=0 collaborate-check, empty non-Go cwd)")
    print()
    for step in summary["steps"]:
        line = f"[{step['outcome']}] Step {step['step']} (PR #{step['pr']}, agent={step['agent']}, exit={step['exit_code']}): {step['title']}"
        print(line)
        if step["step"] == 2:
            print(f"       Yield to PR #{step['holder']} on path(s): {', '.join(step['conflicting_paths'])}")
        elif step["step"] == 4:
            rec = ", ".join(
                f"PR #{r['number']} -> {r['outcome']} (comment_updated={r['comment_updated']})"
                for r in step["reconciled"]
            )
            print(f"       Lease released ({step['pr_state']}); reconciled: {rec}")
    print()
    print(f"Completed in {summary['elapsed_seconds']}s.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
