"""Run the complete Taalmel database checks against an isolated PostgreSQL 16 service.

The normal experiment runs all 18 cases three times. A separate rollback probe
interrupts a genuine lock wait to exercise cleanup on a handled SQL error.
"""

import argparse
import os
from contextlib import contextmanager
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch
from uuid import uuid4

import interleave
from check_reference import load_recording
from interleave import cli_error, psycopg, require


@contextmanager
def verify_cleanup(dsn):
    """Inspect only this run's unique namespace from a separate, fresh connection."""
    token = uuid4()
    with patch.object(interleave, "uuid4", return_value=token):
        yield
    with psycopg.connect(dsn, connect_timeout=6, autocommit=True) as inspector:
        inspector.execute("SET statement_timeout = '10s'")
        count = inspector.execute(
            "SELECT count(*) FROM pg_namespace WHERE nspname = %s",
            ("ilab_" + token.hex,),
        ).fetchone()[0]
        require(count == 0, "The recorder left a test schema behind")


def verify_handled_error(dsn, directory):
    """Raise a real PostgreSQL exception while a second session waits on a lock."""
    witness = interleave.witness_wait
    interrupted = directory / "interrupted.json"

    def interrupt(observer, blocked, blocker, future):
        witness(observer, blocked, blocker, future)
        observer.execute("SELECT 1 / 0")

    # Keep this probe outside the measured set of 54 complete runs.
    with (
        verify_cleanup(dsn),
        patch.object(interleave, "witness_wait", interrupt),
        patch.object(interleave, "ORDERS", ("ABAB",)),
        patch.object(interleave, "STRATEGIES", ("lock",)),
    ):
        try:
            interleave.record(dsn, interrupted)
        except psycopg.errors.DivisionByZero:
            pass
        else:
            raise RuntimeError("The expected error during a confirmed lock wait did not occur")
        require(not interrupted.exists(), "A failed run should not write any output")


def index(data):
    return {(r["strategy"], r["order"]): r for r in data["runs"]}


def verify(dsn, output=None):
    reference = load_recording(original=True)
    with TemporaryDirectory(prefix="taalmel-") as name:
        folder = Path(name)
        path = output or folder / "fresh.json"
        with verify_cleanup(dsn):
            interleave.record(dsn, path)
        measured = load_recording(path)
        # The checker validates server versions independently. PostgreSQL 16.x
        # patch numbers may differ. Compare every ordered event and snapshot.
        require(index(measured) == index(reference), "Fresh traces differ from the recording")
        print(
            f"PASS  PostgreSQL {measured['postgres']} / {measured['isolation']} / psycopg {psycopg.__version__}"
        )
        print("PASS  18 cases x 3 repetitions / 54 database runs")
        print(
            f"PASS  72 normalized frames match the PostgreSQL {reference['postgres']} reference"
        )
        for strategy in interleave.STRATEGIES:
            rows = [r for r in measured["runs"] if r["strategy"] == strategy]
            failed = [r["order"] for r in rows if not r["conserved"]]
            print(
                f"      {strategy:5}   {len(failed)}/{len(rows)} orders oversold  {' '.join(failed)}"
            )
        print("PASS  Normal run left no test schema")
        verify_handled_error(dsn, folder)
        print(
            "PASS  Handled database error during lock wait left no test schema or partial recording"
        )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, help="Optionally keep fresh results at a new path")
    args = parser.parse_args()
    try:
        verify(os.getenv("INTERLEAVE_TEST_DSN"), args.out)
    except (psycopg.Error, RuntimeError, OSError, ValueError) as exc:
        parser.exit(1, f"FAIL  {cli_error(exc)}\n")


if __name__ == "__main__":
    main()
