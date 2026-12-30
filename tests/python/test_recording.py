"""Offline checks for the browser's v1 fixture and the terminal replay.

Run from the repository root with python -m unittest discover -s tests/python -v.
Neither the database driver nor a live PostgreSQL instance is required.
"""

import json
import subprocess
import sys
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory

from lab.check_reference import BASELINE, MODES, ORDERS, load_recording

ROOT = Path(__file__).resolve().parents[2]


class RecordingTests(unittest.TestCase):
    def setUp(self):
        folder = TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.candidate = Path(folder.name) / "candidate.json"
        self.data = json.loads(BASELINE.read_text(encoding="utf-8"))

    def save(self):
        self.candidate.write_text(json.dumps(self.data), encoding="utf-8")

    def run_for(self, order, mode):
        return next(
            row
            for row in self.data["runs"]
            if row["order"] == order and row["strategy"] == mode
        )

    def reject_change(self, expected):
        self.save()
        with self.assertRaisesRegex(ValueError, expected):
            load_recording(self.candidate)

    def test_complete_browser_fixture(self):
        self.assertEqual(BASELINE, ROOT / "public/traces/last-ticket-v1.json")
        recording = load_recording(original=True)
        self.assertEqual(len(recording["runs"]), 18)
        self.assertEqual(sum(len(r["frames"]) for r in recording["runs"]), 72)
        self.assertEqual(
            {(r["strategy"], r["order"]) for r in recording["runs"] if not r["conserved"]},
            {("plain", order) for order in ("ABAB", "ABBA", "BAAB", "BABA")},
        )

    def test_patch_version_change_is_visible_and_reference_is_pinned(self):
        self.data["postgres"] = "16.99"
        self.save()
        self.assertEqual(load_recording(self.candidate)["postgres"], "16.99")
        with self.assertRaisesRegex(ValueError, "16.2"):
            load_recording(self.candidate, original=True)

    def test_reordered_complete_cases_are_valid(self):
        self.data["runs"].reverse()
        self.save()
        self.assertEqual(load_recording(self.candidate), self.data)

    def test_malformed_or_duplicated_json_keys(self):
        raw = json.dumps(self.data)
        for malformed in (
            "{",
            "null",
            "[]",
            '{"case": "duplicate", ' + raw[1:],
            raw.replace('"remaining": 1', '"remaining": 1, "remaining": 1', 1),
            raw.replace('"events":', r'"ev\u0065nts": [], "events":', 1),
        ):
            with self.subTest(candidate=malformed[:50]):
                self.candidate.write_text(malformed, encoding="utf-8")
                with self.assertRaises(ValueError):
                    load_recording(self.candidate)

    def test_invalid_metadata(self):
        for field, value in (
            ("case", "last-ticket-v2"),
            ("isolation", "Serializable"),
            ("postgres", "17.1"),
            ("repetitions", 3.0),
            ("source", "unknown"),
        ):
            with self.subTest(field=field):
                self.data = json.loads(BASELINE.read_text(encoding="utf-8"))
                self.data[field] = value
                self.reject_change("case ID|isolation|PostgreSQL|repetitions|root fields")

    def test_missing_case(self):
        self.data["runs"].pop()
        self.reject_change("18 runs")

    def test_duplicate_case(self):
        self.data["runs"][0] = self.data["runs"][1]
        self.reject_change("duplicate combination")

    def test_illegal_order(self):
        self.data["runs"][0]["order"] = "AAAB"
        self.reject_change("unknown combination")

    def test_invalid_request(self):
        self.run_for("ABAB", "plain")["frames"][0]["requested"][1] = "finish"
        self.reject_change("turn 1")

    def test_unknown_event(self):
        self.run_for("AABB", "lock")["frames"][0]["events"][0][1] = "invented"
        self.reject_change("turn 1")

    def test_three_effects_on_release_are_ordered(self):
        frame = self.run_for("ABBA", "lock")["frames"][3]
        self.assertEqual(
            frame["events"], [["A", "booked"], ["B", "resumed", 0], ["B", "sold_out"]]
        )
        frame["events"].reverse()
        self.reject_change("turn 4")

    def test_wrong_winner(self):
        self.run_for("ABBA", "guard")["frames"][3]["confirmed"] = ["A"]
        self.reject_change("turn 4")

    def test_boolean_does_not_count_as_stock(self):
        self.run_for("ABBA", "lock")["frames"][0]["remaining"] = True
        self.reject_change("turn 1")

    def test_stock_unchanged_but_receipt_disappears(self):
        self.run_for("ABAB", "guard")["frames"][3]["confirmed"].clear()
        self.reject_change("turn 4")

    def test_false_success_for_broken_checkout(self):
        self.run_for("ABBA", "plain")["conserved"] = True
        self.reject_change("conservation flag")

    def test_replay_all_orders_and_strategies_without_driver(self):
        for order in ORDERS:
            for mode in MODES:
                with self.subTest(order=order, mode=mode):
                    # -S disables site-packages. The replay must stay dependency-free.
                    result = subprocess.run(
                        [
                            sys.executable,
                            "-S",
                            str(ROOT / "lab/replay.py"),
                            order,
                            "--strategy",
                            mode,
                        ],
                        cwd=self.candidate.parent,
                        capture_output=True,
                        text=True,
                        check=True,
                        timeout=10,
                    )
                    row = self.run_for(order, mode)
                    expected = "conserved" if row["conserved"] else "oversold"
                    self.assertIn("Inventory " + expected + ".", result.stdout)
                    self.assertIn(
                        "receipts " + ", ".join(row["frames"][-1]["confirmed"]), result.stdout
                    )
                    self.assertEqual(result.stdout.count("Stock "), 4)

    def test_replay_rejects_corrupt_recording_without_issuing_receipts(self):
        self.run_for("AABB", "guard")["frames"][1]["confirmed"] = []
        self.save()
        result = subprocess.run(
            [
                sys.executable,
                "-S",
                str(ROOT / "lab/replay.py"),
                "AABB",
                "--file",
                str(self.candidate),
            ],
            capture_output=True,
            text=True,
            check=False,
            timeout=10,
        )
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("Invalid recording", result.stderr)
        self.assertEqual(result.stdout, "")


if __name__ == "__main__":
    unittest.main()
