"""Record all 18 Taalmel experiments using two buyers and an observer.

This is a local test fixture. Only use a disposable PostgreSQL database.
Each letter requests one action for that buyer. First check, then finish.
Group the optional update, optional booking and commit as a single finish turn.
"""

import argparse
import json
import os
import time
from concurrent.futures import ThreadPoolExecutor
from contextlib import ExitStack
from itertools import combinations
from pathlib import Path
from uuid import uuid4

try:
    import psycopg
    from psycopg import sql
except ImportError as exc:
    raise SystemExit(
        "Install the database driver with python -m pip install -r lab/requirements.txt"
    ) from exc

ORDERS = tuple(
    "".join("A" if i in pos else "B" for i in range(4)) for pos in combinations(range(4), 2)
)
STRATEGIES = ("plain", "lock", "guard")


def require(condition, message):
    if not condition:
        raise RuntimeError(message)


def snapshot(observer):
    row = observer.execute("""
        SELECT remaining, ARRAY(SELECT buyer FROM bookings ORDER BY buyer)
        FROM inventory WHERE id = 1
    """).fetchone()
    return {"remaining": row[0], "confirmed": row[1]}


def check(conn, strategy):
    if strategy == "lock":
        return conn.execute(
            "SELECT remaining FROM inventory WHERE id = 1 FOR UPDATE"
        ).fetchone()[0]
    return conn.execute("SELECT remaining FROM inventory WHERE id = 1").fetchone()[0]


def finish(conn, actor, seen, strategy):
    """Book only after a successful write. Return success only after COMMIT."""
    booked = False
    if seen > 0:
        if strategy == "guard":
            won = conn.execute("""
                UPDATE inventory SET remaining = remaining - 1
                WHERE id = 1 AND remaining > 0 RETURNING remaining
            """).fetchone()
            booked = won is not None
        else:
            # Intentional bug for plain reads. This constant came from Python.
            # FOR UPDATE makes the read current in the locked version.
            conn.execute("UPDATE inventory SET remaining = %s WHERE id = 1", (seen - 1,))
            booked = True
        if booked:
            conn.execute("INSERT INTO bookings (buyer) VALUES (%s)", (actor,))
    conn.execute("COMMIT")
    return "booked" if booked else ("guard_miss" if seen else "sold_out")


def witness_wait(observer, blocked, blocker, future):
    """Advance on a database-reported wait. A slow query alone is insufficient."""
    until = time.monotonic() + 4
    while time.monotonic() < until:
        pids = observer.execute(
            "SELECT pg_blocking_pids(%s::int)", (blocked.info.backend_pid,)
        ).fetchone()[0]
        if blocker.info.backend_pid in pids:
            return
        if future.done():
            future.result()
            raise RuntimeError("Read finished before the expected wait")
        time.sleep(0.005)  # Poll interval only. It never decides who wins.
    raise TimeoutError("Could not confirm the expected blocker")


def experiment(strategy, order, buyers, observer, pool):
    observer.execute("TRUNCATE bookings, inventory")
    observer.execute("INSERT INTO inventory VALUES (1, 1)")
    for conn in buyers.values():
        conn.execute("BEGIN ISOLATION LEVEL READ COMMITTED")
    seen, pending, deferred, finished = {}, {}, set(), set()
    frames = []

    def complete(who):
        result = finish(buyers[who], who, seen[who], strategy)
        finished.add(who)
        return [who, result]

    for index, actor in enumerate(order):
        other = "B" if actor == "A" else "A"
        action = "finish" if actor in order[:index] else "check"
        events = []

        if action == "check":
            if strategy == "lock" and other in seen and other not in finished:
                future = pool.submit(check, buyers[actor], strategy)
                pending[actor] = future
                witness_wait(observer, buyers[actor], buyers[other], future)
                events.append([actor, "wait", other])
            else:
                seen[actor] = check(buyers[actor], strategy)
                events.append([actor, "read", seen[actor]])
        elif actor in pending:
            # The runner defers this intent until the connection is free.
            deferred.add(actor)
            events.append([actor, "queued"])
        else:
            events.append(complete(actor))
            if other in pending:
                seen[other] = pending.pop(other).result(timeout=5)
                events.append([other, "resumed", seen[other]])
                if other in deferred:
                    deferred.remove(other)
                    events.append(complete(other))
        frames.append({"requested": [actor, action], "events": events, **snapshot(observer)})
    require(finished == {"A", "B"} and not pending and not deferred, "Unfinished request")
    final = frames[-1]
    sold = len(final["confirmed"])
    conserved = sold + final["remaining"] == 1 and final["remaining"] >= 0
    overlap = order[0] != order[1]
    expected = 2 if strategy == "plain" and overlap else 1
    require(
        sold == expected and final["remaining"] == 0 and conserved == (sold == 1),
        f"Unexpected outcome for {strategy} {order}",
    )
    events = [event for frame in frames for event in frame["events"]]
    require(
        sum(e[1] == "wait" for e in events) == int(strategy == "lock" and overlap),
        "Unexpected lock trace",
    )
    require(
        sum(e[1] == "guard_miss" for e in events) == int(strategy == "guard" and overlap),
        "Unexpected conditional update result",
    )
    require(sum(e[1] == "booked" for e in events) == sold, "Receipts differ from bookings")
    winner = (
        order[0]
        if strategy == "lock"
        else next(a for i, a in enumerate(order) if a in order[:i])
    )
    require(winner in final["confirmed"], f"Unexpected winner for {strategy} {order}")
    return {"strategy": strategy, "order": order, "frames": frames, "conserved": conserved}


def cancel_if_busy(conn):
    if not conn.closed and conn.info.transaction_status == psycopg.pq.TransactionStatus.ACTIVE:
        conn.cancel()


def run(dsn, repeats=3):
    if not dsn or not dsn.strip():
        raise RuntimeError("Set INTERLEAVE_TEST_DSN for a disposable PostgreSQL 16 database")
    schema_name = "ilab_" + uuid4().hex
    schema = sql.Identifier(schema_name)
    with psycopg.connect(dsn, connect_timeout=6, autocommit=True) as observer:
        require(
            observer.info.dbname.startswith("interleave"),
            "Use a disposable database with a name beginning with interleave",
        )
        require(
            observer.info.server_version // 10000 == 16,
            "Use PostgreSQL 16 for the v1 recording",
        )
        version = observer.execute("SHOW server_version").fetchone()[0].split()[0]
        observer.execute("SET statement_timeout = '10s'")
        observer.execute(sql.SQL("CREATE SCHEMA {}").format(schema))
        try:
            with ExitStack() as stack:
                buyers = {
                    a: stack.enter_context(
                        psycopg.connect(dsn, connect_timeout=6, autocommit=True)
                    )
                    for a in "AB"
                }
                pool = stack.enter_context(ThreadPoolExecutor(max_workers=1))
                # Cancel an in-flight read before the worker joins on exceptional exit.
                # Otherwise a waiting query could outlive the command that owns its lock.
                for buyer in buyers.values():
                    stack.callback(cancel_if_busy, buyer)
                for c in [observer, *buyers.values()]:
                    c.execute(sql.SQL("SET search_path TO {}").format(schema))
                    c.execute("SET statement_timeout = '10s'")
                    c.execute("SET idle_in_transaction_session_timeout = '20s'")
                observer.execute(
                    "CREATE TABLE inventory (id int PRIMARY KEY, remaining int NOT NULL CHECK (remaining >= 0))"
                )
                observer.execute(
                    "CREATE TABLE bookings (buyer text PRIMARY KEY CHECK (buyer IN ('A', 'B')))"
                )
                baseline = None
                for _ in range(repeats):
                    rows = [
                        experiment(s, order, buyers, observer, pool)
                        for s in STRATEGIES
                        for order in ORDERS
                    ]
                    if baseline is None:
                        baseline = rows
                    require(rows == baseline, "A repeat produced a different trace")
        finally:
            observer.execute(sql.SQL("DROP SCHEMA {} CASCADE").format(schema))
            require(
                observer.execute("SELECT to_regnamespace(%s)", (schema_name,)).fetchone()[0]
                is None,
                "Temporary schema cleanup failed",
            )
    return {
        "case": "last-ticket-v1",
        "postgres": version,
        "isolation": "Read Committed",
        "repetitions": repeats,
        "runs": baseline,
    }


def record(dsn, output=None):
    """Publish only a successful three-repeat measurement, never overwrite data."""
    if output is not None and output.exists():
        raise FileExistsError("Use a new file for the recording")
    result = run(dsn)
    if output is not None:
        with output.open("x", encoding="utf-8", newline="\n") as stream:
            json.dump(result, stream, indent=2)
            stream.write("\n")
    return result


def cli_error(exc):
    # Malformed DSNs and libpq errors may quote connection details.
    if isinstance(exc, psycopg.Error):
        return f"PostgreSQL error ({type(exc).__name__}). Check the connection, privileges and timeouts."
    return str(exc)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--repeat",
        type=int,
        default=3,
        choices=[3],
        help="v1 requires three identical repetitions",
    )
    parser.add_argument(
        "--out", type=Path, help="Write a new JSON file. Existing files are preserved."
    )
    args = parser.parse_args()
    try:
        result = record(os.getenv("INTERLEAVE_TEST_DSN"), args.out)
    except (psycopg.Error, RuntimeError, OSError, ValueError) as exc:
        parser.exit(1, f"FAIL  {cli_error(exc)}\n")
    print("PostgreSQL", result["postgres"], "/", result["isolation"])
    print("ORDER    PLAIN    LOCK    GUARD   (committed bookings)")
    for order in ORDERS:
        counts = [
            len(r["frames"][-1]["confirmed"]) for r in result["runs"] if r["order"] == order
        ]
        print(f"{order}        {counts[0]}       {counts[1]}       {counts[2]}")
    print(f"Verified {len(result['runs'])} combinations x {result['repetitions']} repetitions")


if __name__ == "__main__":
    main()
