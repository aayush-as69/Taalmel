import unittest
from lab.banking import verify_ledger, retry_victim


class Ledger(unittest.TestCase):
    def test_either_victim(self):
        for a, b in [(1, 2), (2, 1)]:
            verify_ledger(
                101,
                202,
                [(101, 90000), (202, 80000)],
                [("A", a, 101, 202, 30000), ("B", b, 202, 101, 20000)],
                [
                    ("A", a, 101, -30000),
                    ("A", a, 202, 30000),
                    ("B", b, 202, -20000),
                    ("B", b, 101, 20000),
                ],
            )

    def test_balanced_duplicate(self):
        balances = [(101, 40000), (202, 130000)]
        self.assertEqual(sum(row[1] for row in balances), 170000)
        with self.assertRaisesRegex(ValueError, "repeated"):
            verify_ledger(
                101,
                202,
                balances,
                [("A", 1, 101, 202, 30000)] * 2,
                [("A", 1, 101, -30000), ("A", 1, 202, 30000)] * 2,
            )

    def test_aborted_posting(self):
        with self.assertRaisesRegex(ValueError, "postings"):
            verify_ledger(
                101, 202, [(101, 100000), (202, 70000)], [], [("A", 1, 101, -30000)]
            )

    def test_exhaustion(self):
        events = []

        def abort(n):
            events.append(n)
            raise TimeoutError

        with self.assertRaisesRegex(RuntimeError, "three aborted"):
            retry_victim(abort, lambda: events.append("rollback"), TimeoutError)
        self.assertEqual(events, [2, "rollback", 3, "rollback"])
