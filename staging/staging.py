"""Collaborate Asciidoc v5 — Staging Infrastructure Reference.

Local proof-of-behavior package for GoodShyt Group Inc.
Production HOLD: Do not expose directly to the internet.
Preserves v4.1 web UI and contact catalog; SQLite is a local transactional
fixture while web/dev-guild's PostgreSQL room store remains the target.
"""

from __future__ import annotations

import hashlib
import hmac
import os
import secrets
import sqlite3
import subprocess
import tempfile
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Protocol


VALID_ROLES = frozenset({"owner", "member", "viewer"})
GRANTABLE_ROLES = frozenset({"member", "viewer"})
MAX_PAGE_LIMIT = 200


class AuthorizationError(PermissionError):
    """Raised when an identity lacks permission or membership."""


class MalwareRejectedError(ValueError):
    """Raised when a file fails malware scanning or scanner fails closed."""


class IntegrityError(ValueError):
    """Raised when SHA-256 verification fails."""


@dataclass(frozen=True)
class ScanResult:
    clean: bool
    reason: str


class MalwareScanner(Protocol):
    def scan(self, payload: bytes, filename: str) -> ScanResult: ...


class BlobStorage(Protocol):
    def put_object(self, key: str, payload: bytes, sha256_hex: str) -> None: ...
    def get_object(self, key: str) -> bytes: ...


def sha256_hex(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def _utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _hash_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def _sanitize_filename(filename: str) -> str:
    base = Path(filename).name.strip()
    cleaned = "".join(ch if ch.isalnum() or ch in "._-" else "_" for ch in base)
    return cleaned or "attachment.bin"


class ClamScanner:
    """Fail-closed ClamAV scanner adapter using isolated private temp files."""

    def __init__(self, binary_path: str = "/usr/bin/clamscan", timeout_seconds: int = 30) -> None:
        self.binary_path = binary_path
        self.timeout_seconds = timeout_seconds

    def scan(self, payload: bytes, filename: str) -> ScanResult:
        tmp_path: str | None = None
        try:
            fd, tmp_path = tempfile.mkstemp(prefix="collab-scan-", suffix=".tmp")
            try:
                os.chmod(tmp_path, 0o600)
                with os.fdopen(fd, "wb") as handle:
                    handle.write(payload)
            except Exception:
                try:
                    os.close(fd)
                except OSError:
                    pass
                raise

            proc = subprocess.run(
                [
                    self.binary_path,
                    "--no-summary",
                    "--alert-encrypted=yes",
                    "--alert-exceeds-max=yes",
                    tmp_path,
                ],
                capture_output=True,
                text=True,
                timeout=self.timeout_seconds,
                check=False,
            )
            if proc.returncode == 0:
                return ScanResult(clean=True, reason="clean")
            if proc.returncode == 1:
                return ScanResult(clean=False, reason=proc.stdout.strip() or "malware_detected")
            return ScanResult(
                clean=False,
                reason=f"scanner_error_exit_{proc.returncode}: {proc.stderr.strip()}",
            )
        except subprocess.TimeoutExpired:
            return ScanResult(clean=False, reason="scanner_timeout")
        except FileNotFoundError:
            return ScanResult(clean=False, reason="scanner_unavailable")
        except Exception as exc:  # noqa: BLE001 — fail closed on any scanner fault
            return ScanResult(clean=False, reason=f"scanner_exception: {exc}")
        finally:
            if tmp_path and os.path.exists(tmp_path):
                try:
                    os.unlink(tmp_path)
                except OSError:
                    pass


class PrivateS3:
    """Room-scoped Amazon S3 adapter enforcing AES-256 SSE and SHA-256 metadata."""

    def __init__(self, s3_client: Any, bucket: str, prefix: str = "staging/rooms") -> None:
        self.s3_client = s3_client
        self.bucket = bucket
        self.prefix = prefix.strip("/")

    def build_key(self, room_id: str, attachment_id: str, filename: str) -> str:
        safe_name = _sanitize_filename(filename)
        return f"{self.prefix}/{room_id}/{attachment_id}/{safe_name}"

    def put_object(self, key: str, payload: bytes, sha256_hex_value: str) -> None:
        if not key.startswith(f"{self.prefix}/"):
            raise ValueError("Object key escapes configured staging prefix")
        if sha256_hex(payload) != sha256_hex_value:
            raise IntegrityError("SHA-256 mismatch before S3 upload")
        self.s3_client.put_object(
            Bucket=self.bucket,
            Key=key,
            Body=payload,
            ServerSideEncryption="AES256",
            Metadata={"sha256": sha256_hex_value},
        )

    def get_object(self, key: str) -> bytes:
        if not key.startswith(f"{self.prefix}/"):
            raise ValueError("Object key escapes configured staging prefix")
        response = self.s3_client.get_object(Bucket=self.bucket, Key=key)
        body = response["Body"].read()
        expected = (response.get("Metadata") or {}).get("sha256")
        if expected and not hmac.compare_digest(sha256_hex(body), expected):
            raise IntegrityError("S3 object SHA-256 mismatch")
        return body


class InMemoryBlobStorage:
    """Local test fixture for blob storage (never use in production)."""

    def __init__(self) -> None:
        self._objects: dict[str, bytes] = {}

    def put_object(self, key: str, payload: bytes, sha256_hex_value: str) -> None:
        if sha256_hex(payload) != sha256_hex_value:
            raise IntegrityError("SHA-256 mismatch on put")
        self._objects[key] = bytes(payload)

    def get_object(self, key: str) -> bytes:
        if key not in self._objects:
            raise FileNotFoundError(key)
        return self._objects[key]


class StagingWorkspace:
    """Transactional local staging workspace enforcing auth, messaging, and scan-before-release."""

    def __init__(
        self,
        db_path: str | Path,
        storage: BlobStorage,
        scanner: MalwareScanner,
        s3_prefix: str = "staging/rooms",
    ) -> None:
        self.db_path = str(db_path)
        self.storage = storage
        self.scanner = scanner
        self.s3_prefix = s3_prefix.strip("/")
        self._conn = sqlite3.connect(self.db_path, isolation_level=None)
        self._conn.row_factory = sqlite3.Row
        self._conn.execute("PRAGMA foreign_keys = ON")
        self._init_schema()

    def close(self) -> None:
        self._conn.close()

    def _init_schema(self) -> None:
        self._conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS users (
                user_id TEXT PRIMARY KEY,
                display_name TEXT NOT NULL,
                token_hash TEXT NOT NULL UNIQUE,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS rooms (
                room_id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                created_by TEXT NOT NULL REFERENCES users(user_id),
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS memberships (
                room_id TEXT NOT NULL REFERENCES rooms(room_id),
                user_id TEXT NOT NULL REFERENCES users(user_id),
                role TEXT NOT NULL CHECK (role IN ('owner', 'member', 'viewer')),
                granted_at TEXT NOT NULL,
                PRIMARY KEY (room_id, user_id)
            );

            CREATE TABLE IF NOT EXISTS messages (
                seq INTEGER PRIMARY KEY AUTOINCREMENT,
                message_id TEXT NOT NULL UNIQUE,
                room_id TEXT NOT NULL REFERENCES rooms(room_id),
                sender_id TEXT NOT NULL REFERENCES users(user_id),
                body TEXT NOT NULL,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS attachments (
                attachment_id TEXT PRIMARY KEY,
                room_id TEXT NOT NULL REFERENCES rooms(room_id),
                uploader_id TEXT NOT NULL REFERENCES users(user_id),
                filename TEXT NOT NULL,
                storage_key TEXT NOT NULL UNIQUE,
                sha256 TEXT NOT NULL,
                size_bytes INTEGER NOT NULL,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS room_personas (
                room_id TEXT NOT NULL REFERENCES rooms(room_id),
                persona_id TEXT NOT NULL,
                display_name TEXT NOT NULL,
                added_by TEXT NOT NULL REFERENCES users(user_id),
                added_at TEXT NOT NULL,
                PRIMARY KEY (room_id, persona_id)
            );
            """
        )

    def _authenticate(self, token: str) -> sqlite3.Row:
        if not token:
            raise AuthorizationError("Missing credential token")
        token_digest = _hash_token(token)
        row = self._conn.execute(
            "SELECT user_id, display_name, token_hash FROM users WHERE token_hash = ?",
            (token_digest,),
        ).fetchone()
        if row is None or not hmac.compare_digest(row["token_hash"], token_digest):
            raise AuthorizationError("Invalid credential token")
        return row

    def _get_role(self, room_id: str, user_id: str) -> str | None:
        row = self._conn.execute(
            "SELECT role FROM memberships WHERE room_id = ? AND user_id = ?",
            (room_id, user_id),
        ).fetchone()
        return row["role"] if row else None

    def provision_user(self, display_name: str) -> tuple[str, str]:
        """Operator method: provisions a user and returns (user_id, sensitive_256bit_token)."""
        user_id = f"usr_{secrets.token_hex(8)}"
        token = secrets.token_hex(32)  # 256-bit opaque credential
        token_digest = _hash_token(token)
        with self._conn:
            self._conn.execute(
                "INSERT INTO users (user_id, display_name, token_hash, created_at) VALUES (?, ?, ?, ?)",
                (user_id, display_name, token_digest, _utc_now()),
            )
        return user_id, token

    def create_room(self, token: str, name: str) -> str:
        user = self._authenticate(token)
        room_id = f"rm_{secrets.token_hex(8)}"
        now = _utc_now()
        self._conn.execute("BEGIN IMMEDIATE")
        try:
            self._conn.execute(
                "INSERT INTO rooms (room_id, name, created_by, created_at) VALUES (?, ?, ?, ?)",
                (room_id, name, user["user_id"], now),
            )
            self._conn.execute(
                "INSERT INTO memberships (room_id, user_id, role, granted_at) VALUES (?, ?, 'owner', ?)",
                (room_id, user["user_id"], now),
            )
            self._conn.execute("COMMIT")
        except Exception:
            self._conn.execute("ROLLBACK")
            raise
        return room_id

    def grant_role(self, owner_token: str, room_id: str, target_user_id: str, role: str) -> None:
        if role not in GRANTABLE_ROLES:
            raise ValueError(f"Role must be one of {sorted(GRANTABLE_ROLES)}")
        actor = self._authenticate(owner_token)
        self._conn.execute("BEGIN IMMEDIATE")
        try:
            actor_role = self._get_role(room_id, actor["user_id"])
            if actor_role != "owner":
                raise AuthorizationError("Only room owners may grant membership")
            self._conn.execute(
                """
                INSERT INTO memberships (room_id, user_id, role, granted_at)
                VALUES (?, ?, ?, ?)
                ON CONFLICT(room_id, user_id) DO UPDATE SET role = excluded.role, granted_at = excluded.granted_at
                """,
                (room_id, target_user_id, role, _utc_now()),
            )
            self._conn.execute("COMMIT")
        except Exception:
            self._conn.execute("ROLLBACK")
            raise

    def revoke_membership(self, owner_token: str, room_id: str, target_user_id: str) -> None:
        actor = self._authenticate(owner_token)
        self._conn.execute("BEGIN IMMEDIATE")
        try:
            actor_role = self._get_role(room_id, actor["user_id"])
            if actor_role != "owner":
                raise AuthorizationError("Only room owners may revoke membership")
            if target_user_id == actor["user_id"]:
                raise AuthorizationError("Owner cannot self-revoke without transferring ownership")
            self._conn.execute(
                "DELETE FROM memberships WHERE room_id = ? AND user_id = ?",
                (room_id, target_user_id),
            )
            self._conn.execute("COMMIT")
        except Exception:
            self._conn.execute("ROLLBACK")
            raise

    def send_message(self, token: str, room_id: str, body: str) -> dict[str, Any]:
        """Transactionally verifies membership + role and derives sender from credential."""
        user = self._authenticate(token)
        if not body or not body.strip():
            raise ValueError("Message body cannot be empty")
        message_id = f"msg_{secrets.token_hex(8)}"
        now = _utc_now()
        self._conn.execute("BEGIN IMMEDIATE")
        try:
            role = self._get_role(room_id, user["user_id"])
            if role not in ("owner", "member"):
                raise AuthorizationError("Sending messages requires owner or member role")
            cursor = self._conn.execute(
                """
                INSERT INTO messages (message_id, room_id, sender_id, body, created_at)
                VALUES (?, ?, ?, ?, ?)
                """,
                (message_id, room_id, user["user_id"], body, now),
            )
            seq = cursor.lastrowid
            self._conn.execute("COMMIT")
        except Exception:
            self._conn.execute("ROLLBACK")
            raise
        return {
            "seq": seq,
            "message_id": message_id,
            "room_id": room_id,
            "sender_id": user["user_id"],
            "sender_name": user["display_name"],
            "body": body,
            "created_at": now,
        }

    def list_messages(
        self,
        token: str,
        room_id: str,
        after_seq: int = 0,
        limit: int = MAX_PAGE_LIMIT,
    ) -> dict[str, Any]:
        user = self._authenticate(token)
        role = self._get_role(room_id, user["user_id"])
        if role not in VALID_ROLES:
            raise AuthorizationError("Room membership required to read messages")
        bounded_limit = max(1, min(limit, MAX_PAGE_LIMIT))
        rows = self._conn.execute(
            """
            SELECT m.seq, m.message_id, m.room_id, m.sender_id, u.display_name AS sender_name,
                   m.body, m.created_at
            FROM messages m
            JOIN users u ON u.user_id = m.sender_id
            WHERE m.room_id = ? AND m.seq > ?
            ORDER BY m.seq ASC
            LIMIT ?
            """,
            (room_id, after_seq, bounded_limit),
        ).fetchall()
        items = [dict(r) for r in rows]
        next_cursor = items[-1]["seq"] if items else after_seq
        return {"messages": items, "next_cursor": next_cursor}

    def upload_attachment(
        self,
        token: str,
        room_id: str,
        filename: str,
        payload: bytes,
    ) -> dict[str, Any]:
        """Permission check -> fail-closed ClamAV scan -> SHA-256 -> private storage -> DB commit."""
        user = self._authenticate(token)
        role = self._get_role(room_id, user["user_id"])
        if role not in ("owner", "member"):
            raise AuthorizationError("Uploading attachments requires owner or member role")

        verdict = self.scanner.scan(payload, filename)
        if not verdict.clean:
            raise MalwareRejectedError(f"Attachment rejected by scanner: {verdict.reason}")

        digest = sha256_hex(payload)
        attachment_id = f"att_{secrets.token_hex(8)}"
        safe_name = _sanitize_filename(filename)
        storage_key = f"{self.s3_prefix}/{room_id}/{attachment_id}/{safe_name}"

        # Upload only after clean verdict
        self.storage.put_object(storage_key, payload, digest)

        now = _utc_now()
        self._conn.execute("BEGIN IMMEDIATE")
        try:
            # Re-verify membership inside write transaction
            if self._get_role(room_id, user["user_id"]) not in ("owner", "member"):
                raise AuthorizationError("Membership revoked during upload")
            self._conn.execute(
                """
                INSERT INTO attachments
                    (attachment_id, room_id, uploader_id, filename, storage_key, sha256, size_bytes, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (attachment_id, room_id, user["user_id"], safe_name, storage_key, digest, len(payload), now),
            )
            self._conn.execute("COMMIT")
        except Exception:
            self._conn.execute("ROLLBACK")
            raise

        return {
            "attachment_id": attachment_id,
            "room_id": room_id,
            "uploader_id": user["user_id"],
            "filename": safe_name,
            "storage_key": storage_key,
            "sha256": digest,
            "size_bytes": len(payload),
            "created_at": now,
        }

    def download_attachment(self, token: str, room_id: str, attachment_id: str) -> tuple[str, bytes]:
        user = self._authenticate(token)
        if self._get_role(room_id, user["user_id"]) not in VALID_ROLES:
            raise AuthorizationError("Room membership required to download attachments")
        row = self._conn.execute(
            """
            SELECT filename, storage_key, sha256
            FROM attachments
            WHERE attachment_id = ? AND room_id = ?
            """,
            (attachment_id, room_id),
        ).fetchone()
        if row is None:
            raise AuthorizationError("Attachment not found in authorized room")
        payload = self.storage.get_object(row["storage_key"])
        if not hmac.compare_digest(sha256_hex(payload), row["sha256"]):
            raise IntegrityError("Downloaded attachment failed SHA-256 verification")
        return row["filename"], payload

    def add_persona(self, token: str, room_id: str, persona_id: str, display_name: str) -> dict[str, Any]:
        """Registers a UI-only AI character persona; grants zero user/file/admin permissions."""
        user = self._authenticate(token)
        self._conn.execute("BEGIN IMMEDIATE")
        try:
            if self._get_role(room_id, user["user_id"]) not in ("owner", "member"):
                raise AuthorizationError("Only owners or members can add room personas")
            now = _utc_now()
            self._conn.execute(
                """
                INSERT OR REPLACE INTO room_personas (room_id, persona_id, display_name, added_by, added_at)
                VALUES (?, ?, ?, ?, ?)
                """,
                (room_id, persona_id, display_name, user["user_id"], now),
            )
            self._conn.execute("COMMIT")
        except Exception:
            self._conn.execute("ROLLBACK")
            raise
        return {
            "room_id": room_id,
            "persona_id": persona_id,
            "display_name": display_name,
            "grants_permissions": False,
        }
