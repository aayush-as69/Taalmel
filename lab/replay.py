"""Read recorded traces, without database access or installed packages."""

import argparse
from pathlib import Path

from check_reference import BASELINE, MODES, ORDERS, load_recording


def describe(event):
    actor, kind, *args = event
    descriptions = {
        "read": lambda: f"read {args[0]} remaining",
        "wait": lambda: f"waiting for {args[0]} to release the row",
        "resumed": lambda: f"read resumed with {args[0]} remaining",
        "queued": lambda: "finish queued by the runner",
        "booked": lambda: "booking committed",
        "sold_out": lambda: "no stock at check, no booking",
        "guard_miss": lambda: "update returned no row, no booking",
    }
    return actor + " " + descriptions[kind]()


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("order", nargs="?", default="ABAB", type=str.upper, choices=ORDERS)
    p.add_argument("--strategy", choices=MODES)
    p.add_argument("--file", type=Path, default=BASELINE)
    args = p.parse_args()
    try:
        data = load_recording(args.file, original=args.file == BASELINE)
    except (OSError, ValueError, RecursionError) as exc:
        p.error(f"Invalid recording. {exc}")
    print(f"Recorded on PostgreSQL {data['postgres']} at {data['isolation']}")
    runs = [
        r
        for r in data["runs"]
        if r["order"] == args.order
        and (args.strategy is None or r["strategy"] == args.strategy)
    ]
    if not runs:
        p.error("No matching recording")
    for run in runs:
        print()
        print(run["order"], "/", run["strategy"])
        for i, frame in enumerate(run["frames"], 1):
            command = " ".join(frame["requested"])
            events = " | ".join(describe(e) for e in frame["events"])
            buyers = ", ".join(frame["confirmed"]) or "none"
            print(f"  {i}. {command:<8}  {events}")
            print(f"     Stock {frame['remaining']}  /  receipts {buyers}")
        final = run["frames"][-1]
        left = final["remaining"]
        bookings = len(final["confirmed"])
        result = "conserved" if run["conserved"] else "oversold"
        print(f"  {bookings} booked, {left} left. Inventory {result}.")


if __name__ == "__main__":
    main()
