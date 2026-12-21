"""5 workspace behavior tests using real SQLite + mock scanner/blob storage."""

import tempfile
import unittest
from pathlib import Path

from staging import (
    AuthorizationError,
    InMemoryBlobStorage,
    IntegrityError,
    MalwareRejectedError,
    ScanResult,
    StagingWorkspace,
)


class StubScanner:
    def __init__(self, clean: bool = True, reason: str = "clean") -> None:
        self.clean = clean
        self.reason = reason
        self.calls: list[str] = []

    def scan(self, payload: bytes, filename: str) -> ScanResult:
        self.calls.append(filename)
        return ScanResult(clean=self.clean, reason=self.reason)


class TestStagingWorkspace(unittest.TestCase):
    def setUp(self) -> None:
        self.tmpdir = tempfile.TemporaryDirectory()
        self.db_path = Path(self.tmpdir.name) / "staging.sqlite3"
        self.storage = InMemoryBlobStorage()
        self.scanner = StubScanner(clean=True)
        self.ws = StagingWorkspace(self.db_path, self.storage, self.scanner)

    def tearDown(self) -> None:
        self.ws.close()
        self.tmpdir.cleanup()

    def test_01_persistent_messaging_and_reopen_recovery(self) -> None:
        owner_id, owner_token = self.ws.provision_user("Owner")
        room_id = self.ws.create_room(owner_token, "Collaborate Asciidoc")
        sent = self.ws.send_message(owner_token, room_id, "First durable message")
        self.assertEqual(sent["sender_id"], owner_id)

        self.ws.close()
        self.ws = StagingWorkspace(self.db_path, self.storage, self.scanner)

        page = self.ws.list_messages(owner_token, room_id)
        self.assertEqual(len(page["messages"]), 1)
        self.assertEqual(page["messages"][0]["body"], "First durable message")
        self.assertEqual(page["messages"][0]["sender_id"], owner_id)

    def test_02_cursor_pagination_200_messages(self) -> None:
        _, owner_token = self.ws.provision_user("Owner")
        room_id = self.ws.create_room(owner_token, "High Volume Room")
        for i in range(205):
            self.ws.send_message(owner_token, room_id, f"msg-{i}")

        page1 = self.ws.list_messages(owner_token, room_id, after_seq=0, limit=200)
        self.assertEqual(len(page1["messages"]), 200)
        self.assertEqual(page1["messages"][0]["body"], "msg-0")
        self.assertEqual(page1["messages"][-1]["body"], "msg-199")

        page2 = self.ws.list_messages(owner_token, room_id, after_seq=page1["next_cursor"], limit=200)
        self.assertEqual(len(page2["messages"]), 5)
        self.assertEqual(page2["messages"][0]["body"], "msg-200")
        self.assertEqual(page2["messages"][-1]["body"], "msg-204")

    def test_03_role_permission_matrix_and_revocation(self) -> None:
        _, owner_token = self.ws.provision_user("Owner")
        member_id, member_token = self.ws.provision_user("Member")
        viewer_id, viewer_token = self.ws.provision_user("Viewer")
        _, outsider_token = self.ws.provision_user("Outsider")

        room_id = self.ws.create_room(owner_token, "Security Room")
        self.ws.grant_role(owner_token, room_id, member_id, "member")
        self.ws.grant_role(owner_token, room_id, viewer_id, "viewer")

        # Member can send; viewer cannot send or upload; neither can grant roles
        self.ws.send_message(member_token, room_id, "Member message")
        with self.assertRaises(AuthorizationError):
            self.ws.send_message(viewer_token, room_id, "Viewer blocked")
        with self.assertRaises(AuthorizationError):
            self.ws.upload_attachment(viewer_token, room_id, "note.txt", b"hello")
        with self.assertRaises(AuthorizationError):
            self.ws.grant_role(member_token, room_id, viewer_id, "member")
        with self.assertRaises(AuthorizationError):
            self.ws.list_messages(outsider_token, room_id)

        # Viewer can read; after revocation, member loses access
        self.assertEqual(len(self.ws.list_messages(viewer_token, room_id)["messages"]), 1)
        self.ws.revoke_membership(owner_token, room_id, member_id)
        with self.assertRaises(AuthorizationError):
            self.ws.send_message(member_token, room_id, "Revoked member")
        with self.assertRaises(AuthorizationError):
            self.ws.list_messages(member_token, room_id)

    def test_04_upload_scan_before_storage_and_sha256_download(self) -> None:
        _, owner_token = self.ws.provision_user("Owner")
        viewer_id, viewer_token = self.ws.provision_user("Viewer")
        room_id = self.ws.create_room(owner_token, "Files Room")
        self.ws.grant_role(owner_token, room_id, viewer_id, "viewer")

        meta = self.ws.upload_attachment(owner_token, room_id, "spec.adoc", b"= Collaborate\n")
        self.assertEqual(self.scanner.calls, ["spec.adoc"])

        name, data = self.ws.download_attachment(viewer_token, room_id, meta["attachment_id"])
        self.assertEqual(name, "spec.adoc")
        self.assertEqual(data, b"= Collaborate\n")

        # Tampering with stored blob must fail SHA-256 verification
        self.storage._objects[meta["storage_key"]] = b"tampered"
        with self.assertRaises(IntegrityError):
            self.ws.download_attachment(viewer_token, room_id, meta["attachment_id"])

        # Infected/rejected file never enters storage
        self.scanner.clean = False
        self.scanner.reason = "EICAR-Test-File"
        before_count = len(self.storage._objects)
        with self.assertRaises(MalwareRejectedError):
            self.ws.upload_attachment(owner_token, room_id, "bad.bin", b"eicar")
        self.assertEqual(len(self.storage._objects), before_count)

    def test_05_personas_remain_isolated_from_user_permissions(self) -> None:
        _, owner_token = self.ws.provision_user("Owner")
        room_id = self.ws.create_room(owner_token, "Persona Room")
        persona = self.ws.add_persona(owner_token, room_id, "openai-codex-cli", "OpenAI Codex CLI")
        self.assertFalse(persona["grants_permissions"])

        # Persona ID cannot authenticate as a user or access room messages
        with self.assertRaises(AuthorizationError):
            self.ws.list_messages("openai-codex-cli", room_id)


if __name__ == "__main__":
    unittest.main()
