"""Independently check a complete Taalmel v1 recording. Python 3.10+, no dependencies.

The expected events below are test oracles for the six orders and three strategies.
This utility reads JSON only. It never runs a database or generates product data.
"""

import argparse
import json
import re
import sys
from itertools import combinations
from pathlib import Path

BASELINE = Path(__file__).resolve().parents[1] / "public" / "traces" / "last-ticket-v1.json"
MODES = ("plain", "lock", "guard")
ORDERS = tuple(
    "".join("A" if i in a else "B" for i in range(4)) for a in combinations(range(4), 2)
)


def check(condition, message):
    if not condition:
        raise ValueError(message)


def canonical(value):
    # Distinguish JSON booleans from 0 and 1 and preserve event order.
    return json.dumps(value, sort_keys=True, allow_nan=False, ensure_ascii=True)


def unique_object(pairs):
    result = {}
    for key, value in pairs:
        check(key not in result, f"duplicate JSON field {key!r}")
        result[key] = value
    return result


def expected_events(mode, order):
    """Express the three schedule shapes relative to the first buyer."""
    first = order[0]
    other = "B" if first == "A" else "A"
    initial = [[first, "read", 1]]
    if order[1] == first:
        return [initial, [[first, "booked"]], [[other, "read", 0]], [[other, "sold_out"]]]
    if mode == "lock":
        waiting = [[other, "wait", first]]
        release = [[first, "booked"], [other, "resumed", 0]]
        if order[2] == first:
            return [initial, waiting, release, [[other, "sold_out"]]]
        return [initial, waiting, [[other, "queued"]], release + [[other, "sold_out"]]]
    return [
        initial,
        [[other, "read", 1]],
        [[order[2], "booked"]],
        [[order[3], "guard_miss" if mode == "guard" else "booked"]],
    ]


def load_recording(path=BASELINE, original=False):
    """Load only trustworthy v1 evidence. Keep the teaching bug intact."""
    data = json.loads(path.read_text(encoding="utf-8"), object_pairs_hook=unique_object)
    check(isinstance(data, dict), "root must be an object")
    check(set(data) == {"case", "postgres", "isolation", "repetitions", "runs"}, "root fields")
    check(data["case"] == "last-ticket-v1", "case ID")
    check(data["isolation"] == "Read Committed", "isolation level")
    check(
        type(data["repetitions"]) is int and data["repetitions"] == 3,
        "expected three repetitions",
    )
    pg = data["postgres"]
    check(isinstance(pg, str) and re.fullmatch(r"16[.][0-9]+", pg), "expected PostgreSQL 16.x")
    if original:
        check(pg == "16.2", "the reference recording was made with PostgreSQL 16.2")
    check(isinstance(data["runs"], list) and len(data["runs"]) == 18, "expected 18 runs")
    keys, history = set(), {}
    failed = {s: [] for s in MODES}
    for run in data["runs"]:
        check(
            isinstance(run, dict) and set(run) == {"strategy", "order", "frames", "conserved"},
            "run fields",
        )
        mode, order = run["strategy"], run["order"]
        label = f"{mode}/{order}"
        check(mode in MODES and order in ORDERS, f"{label} unknown combination")
        check((mode, order) not in keys, f"{label} duplicate combination")
        keys.add((mode, order))
        check(
            isinstance(run["frames"], list) and len(run["frames"]) == 4,
            f"{label} expected four frames",
        )
        confirmed = []
        stock = 1
        for i, (actor, events, frame) in enumerate(
            zip(order, expected_events(mode, order), run["frames"])
        ):
            action = "check" if actor not in order[:i] else "finish"
            for event in events:
                if event[1] == "booked":
                    confirmed.append(event[0])
                    stock = 0
            expected = {
                "requested": [actor, action],
                "events": events,
                "remaining": stock,
                "confirmed": sorted(confirmed),
            }
            name = f"{label} turn {i + 1}"
            check(
                canonical(frame) == canonical(expected),
                f"{name} unexpected event, request or committed state",
            )
            prefix = mode, order[: i + 1]
            check(history.setdefault(prefix, frame) == frame, f"{name} inconsistent prefix")
        ok = stock >= 0 and stock + len(confirmed) == 1
        check(run["conserved"] is ok, f"{label} wrong conservation flag")
        if not ok:
            failed[mode].append(order)
    check(len(keys) == 18 and len(history) == 54, "incomplete coverage")
    check(sorted(failed["plain"]) == ["ABAB", "ABBA", "BAAB", "BABA"], "plain baseline changed")
    check(not failed["lock"] and not failed["guard"], "repair failed")
    return data


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument(
        "candidate", nargs="?", type=Path, help="optional new PostgreSQL 16.x recording"
    )
    args = p.parse_args()
    try:
        pg = load_recording(args.candidate or BASELINE, original=args.candidate is None)[
            "postgres"
        ]
    except (OSError, ValueError, TypeError, KeyError, RecursionError) as exc:
        print(f"FAIL  {exc}", file=sys.stderr)
        return 1
    print(
        f"PASS  PostgreSQL {pg} recording / 18 combinations / 72 frames / 54 distinct nonempty prefixes by strategy"
    )
    print("Oversold orders  plain 4/6 | lock 0/6 | guard 0/6")
    print(
        "This checks recorded data only. Run the database experiment separately to reproduce it."
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
