"""3 adapter and security boundary tests using mocks."""

import io
import subprocess
import unittest
from unittest.mock import MagicMock, patch

from staging import ClamScanner, IntegrityError, PrivateS3, sha256_hex


class TestAdapterBoundaries(unittest.TestCase):
    def test_01_private_s3_enforces_prefix_aes256_and_sha256(self) -> None:
        mock_client = MagicMock()
        payload = b"encrypted-attachment-body"
        digest = sha256_hex(payload)

        adapter = PrivateS3(mock_client, bucket="collab-staging-bucket", prefix="staging/rooms")
        key = adapter.build_key("rm_1", "att_1", "../secret/report.pdf")
        self.assertEqual(key, "staging/rooms/rm_1/att_1/report.pdf")

        adapter.put_object(key, payload, digest)
        mock_client.put_object.assert_called_once_with(
            Bucket="collab-staging-bucket",
            Key=key,
            Body=payload,
            ServerSideEncryption="AES256",
            Metadata={"sha256": digest},
        )

        # Escaping prefix is rejected
        with self.assertRaises(ValueError):
            adapter.put_object("other/prefix/file.txt", payload, digest)

        # Corrupted download fails SHA-256 check
        mock_client.get_object.return_value = {
            "Body": io.BytesIO(b"corrupted"),
            "Metadata": {"sha256": digest},
        }
        with self.assertRaises(IntegrityError):
            adapter.get_object(key)

    def test_02_clam_scanner_accepts_only_clean_exit_zero(self) -> None:
        scanner = ClamScanner(binary_path="/usr/bin/clamscan", timeout_seconds=10)

        with patch("staging.staging.subprocess.run") as mock_run:
            mock_run.return_value = subprocess.CompletedProcess(
                args=["/usr/bin/clamscan"], returncode=0, stdout="", stderr=""
            )
            res = scanner.scan(b"clean-file", "clean.txt")
            self.assertTrue(res.clean)

            mock_run.return_value = subprocess.CompletedProcess(
                args=["/usr/bin/clamscan"], returncode=1, stdout="FOUND Eicar-Signature", stderr=""
            )
            res_infected = scanner.scan(b"infected", "bad.txt")
            self.assertFalse(res_infected.clean)
            self.assertIn("Eicar", res_infected.reason)

    def test_03_clam_scanner_fails_closed_on_timeout_and_missing_binary(self) -> None:
        scanner = ClamScanner(binary_path="/nonexistent/clamscan", timeout_seconds=5)

        with patch("staging.staging.subprocess.run", side_effect=FileNotFoundError):
            res_missing = scanner.scan(b"data", "doc.pdf")
            self.assertFalse(res_missing.clean)
            self.assertEqual(res_missing.reason, "scanner_unavailable")

        with patch(
            "staging.staging.subprocess.run",
            side_effect=subprocess.TimeoutExpired(cmd="clamscan", timeout=5),
        ):
            res_timeout = scanner.scan(b"data", "archive.zip")
            self.assertFalse(res_timeout.clean)
            self.assertEqual(res_timeout.reason, "scanner_timeout")


if __name__ == "__main__":
    unittest.main()
