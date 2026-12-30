"""End-to-end tests for scripts/demo_conflict_handoff.py."""
import json
import pathlib
import subprocess
import sys
import unittest

ROOT = pathlib.Path(__file__).resolve().parents[1]
SCRIPT = ROOT / "scripts" / "demo_conflict_handoff.py"


class DemoConflictHandoffTest(unittest.TestCase):
    def test_demo_json_walkthrough_passes(self):
        proc = subprocess.run(
            [sys.executable, str(SCRIPT), "--json"],
            cwd=ROOT,
            capture_output=True,
            text=True,
            timeout=120,
            check=False,
        )
        self.assertEqual(proc.returncode, 0, proc.stderr)
        data = json.loads(proc.stdout)
        self.assertTrue(data["binary_built_cgo_disabled"])
        self.assertTrue(data["hermetic_empty_cwd"])
        steps = data["steps"]
        self.assertEqual(len(steps), 4)

        self.assertEqual(steps[0]["outcome"], "PASS")
        self.assertEqual(steps[0]["exit_code"], 0)
        self.assertEqual(steps[0]["agent"], "claude")

        self.assertEqual(steps[1]["outcome"], "BLOCKED")
        self.assertEqual(steps[1]["exit_code"], 1)
        self.assertEqual(steps[1]["holder"], 24)
        self.assertEqual(steps[1]["conflicting_paths"], ["src/auth/session.ts"])

        self.assertEqual(steps[2]["outcome"], "PASS")
        self.assertEqual(steps[2]["exit_code"], 0)

        self.assertEqual(steps[3]["outcome"], "PASS")
        self.assertEqual(steps[3]["pr_state"], "merged")
        self.assertFalse(steps[3]["lease_held"])
        self.assertEqual(len(steps[3]["reconciled"]), 1)
        self.assertEqual(steps[3]["reconciled"][0]["number"], 28)
        self.assertEqual(steps[3]["reconciled"][0]["outcome"], "PASS")
        self.assertTrue(steps[3]["reconciled"][0]["comment_updated"])

    def test_demo_human_output(self):
        proc = subprocess.run(
            [sys.executable, str(SCRIPT)],
            cwd=ROOT,
            capture_output=True,
            text=True,
            timeout=120,
            check=False,
        )
        self.assertEqual(proc.returncode, 0, proc.stderr)
        self.assertIn("[PASS] Step 1", proc.stdout)
        self.assertIn("[BLOCKED] Step 2", proc.stdout)
        self.assertIn("src/auth/session.ts", proc.stdout)
        self.assertIn("[PASS] Step 3", proc.stdout)
        self.assertIn("[PASS] Step 4", proc.stdout)
        self.assertIn("PR #28 -> PASS", proc.stdout)


if __name__ == "__main__":
    unittest.main()
