from banking import verify_ledger, retry_victim
import os, sys, json, tempfile, sqlite3, time, uuid
from concurrent.futures import ThreadPoolExecutor
from contextlib import ExitStack, closing
from pathlib import Path

if not __debug__:
    raise RuntimeError("Recording requires assertions enabled")
runs = {}


def emit(title, sql="", edges=()):
    frames.append(dict(title=title, sql=sql, state=observe(), edges=list(edges)))


def bank(x, y, p, q, mode):
    actor = ["A", "B"]

    def lock(i, k):
        query = f"select balance from accounts where id={k} for update"
        return execute(i, query)

    execute(
        2, "create table accounts(id int primary key,balance int check(balance>=0))"
    )
    execute(2, f"insert into accounts values ({x},100000),({y},70000)")
    execute(
        2,
        "create table ledger(tx text primary key, attempt int, debit int, credit int, paise int)",
    )

    execute(
        2,
        "create table postings(tx text references ledger, attempt int, account int references accounts, paise int, primary key(tx,account))",
    )

    def snapshot():
        rows = execute(2, "select * from ledger order by tx")
        b = execute(2, "select * from accounts order by id")
        verify_ledger(x, y, b, rows, execute(2, "select * from postings"))
        return (
            " · ".join(f"{k}  ₹{v//100}" for k, v in b)
            + " | "
            + " ".join(
                f"{t}.{n} −₹{v//100} ({d}) +₹{v//100} ({c})" for t, n, d, c, v in rows
            )
        )

    global observe
    observe = snapshot
    emit(f"A {x} → {y} ₹300 · B {y} → {x} ₹200")

    def first(i):
        return x if mode == "Ordered" or not i else y

    def other(i):
        return x + y - first(i)

    def begin(i, n=1):
        execute(i, "begin")
        lock(i, first(i))
        emit(
            f"{actor[i]}.{n} holds {first(i)}",
            f"BEGIN; SELECT balance FROM accounts WHERE id={first(i)} FOR UPDATE",
        )

    def commit(i, n=1):
        d, c, v = (x, y, 30000) if not i else (y, x, 20000)
        execute(i, f"insert into ledger values ('{actor[i]}',{n},{d},{c},{v})")
        db[i].execute(
            "insert into postings values (%s,%s,%s,%s),(%s,%s,%s,%s)",
            (actor[i], n, d, -v, actor[i], n, c, v),
        )
        execute(i, f"update accounts set balance=balance-{v} where id={d}")
        execute(i, f"update accounts set balance=balance+{v} where id={c}")
        execute(i, "commit")
        emit(
            f"{actor[i]}.{n} committed",
            "INSERT INTO ledger …; UPDATE accounts …; COMMIT",
        )

    begin(p)
    if mode == "Serial":
        lock(p, other(p))
        commit(p)
        begin(q)
        lock(q, other(q))
        commit(q)
        return
    if mode == "Wait":
        lock(p, other(p))
        emit(actor[p] + " holds both accounts")
    if mode in ("Wait", "Ordered"):
        p, q = q, p
    else:
        begin(q)
    if mode in ("Wait", "Ordered"):
        execute(p, "begin")
    key = first(p) if mode in ("Wait", "Ordered") else other(p)
    with ThreadPoolExecutor() as pool:
        f = pool.submit(lock, p, key)

        def wait(i, j):
            end = time.monotonic() + 3
            while time.monotonic() < end:
                if execute(
                    2,
                    f"select {db[j].info.backend_pid}=any(pg_blocking_pids({db[i].info.backend_pid}))",
                )[0][0]:
                    return
            raise RuntimeError("missing blocker")

        wait(p, q)
        edges = [f"{actor[p]} → {actor[q]} · {key}"]
        emit(
            f"{actor[p]} waits for {actor[q]} on {key}",
            f"SELECT … WHERE id={key} FOR UPDATE",
            edges,
        )
        if mode != "Cycle":
            if mode == "Ordered":
                lock(q, other(q))
            commit(q)
            f.result()
            lock(p, other(p))
            commit(p)
            return
        g = pool.submit(lock, q, other(q))
        wait(q, p)
        emit(
            f"{actor[q]} requests {other(q)} · cycle",
            "pg_blocking_pids",
            edges + [f"{actor[q]} → {actor[p]} · {other(q)}"],
        )
        for i, h in [(p, f), (q, g)]:
            try:
                h.result()
            except psycopg.errors.DeadlockDetected:
                victim = i
                execute(i, "rollback")
        emit(f"{actor[victim]}.1 aborted · locks released", "40P01 · ROLLBACK")
        commit(1 - victim)

        def retry(n):
            begin(victim, n)
            lock(victim, other(victim))
            commit(victim, n)

        retry_victim(
            retry, lambda: execute(victim, "rollback"), psycopg.errors.DeadlockDetected
        )
    assert len(execute(2, "select * from ledger")) == 2
    # Exercise rejected transactions after recording, never publish them as frames.
    original = snapshot()
    for sql, error in [
        (
            "insert into ledger select * from ledger where tx='A'",
            psycopg.errors.UniqueViolation,
        ),
        ("insert into ledger values ('A',3,202,101,1)", psycopg.errors.UniqueViolation),
        ("update accounts set balance=balance-200000", psycopg.errors.CheckViolation),
    ]:
        execute(0, "begin")
        try:
            execute(0, sql)
        except error:
            execute(0, "rollback")
        else:
            raise AssertionError("invalid transaction accepted")
        assert snapshot() == original


def stock(case, level, locking):
    global observe
    execute(
        2,
        "create table stock(id int primary key, qty int)"
        + (" engine=InnoDB" if mysql else ""),
    )
    skew = case == "Capacity"
    if not skew:
        execute(2, "insert into stock values (1,5),(2,2),(3,8)")

    def snapshot():
        rows = execute(2, "select * from stock order by id")
        return (
            "Reserved " + str(sum(v for _, v in rows)) + "/10 · " if skew else ""
        ) + " · ".join(f"P{k} = {v}" for k, v in rows)

    observe = snapshot
    start = "start transaction" if mysql else "begin isolation level " + level
    for i in range(2):
        if mysql:
            execute(i, "set transaction isolation level " + level)
        execute(i, start)
    emit("A + B · BEGIN", start)
    read = (
        "select id from stock where qty<5 order by id"
        if case == "Phantom"
        else "select qty from stock where id=1"
    ) + (" for update" if locking else "")

    def show(a, r):
        emit(a + " reads " + str([v for v, in r]), read)

    if skew:
        read = "select coalesce(sum(qty),0) from stock"
        for i in range(2):
            show("AB"[i], execute(i, read))
        for i in range(2):
            try:
                execute(i, f"insert into stock values ({i+1},6)")
                execute(i, "commit")
                emit("AB"[i] + " reserves 6", "INSERT …; COMMIT")
            except psycopg.errors.SerializationFailure:
                execute(i, "rollback")
                emit("40001 · rollback")
                execute(i, start)
                assert execute(i, read)[0][0] == 6
                execute(i, "commit")
                emit("Retry · only 4 free, decline", read)
        assert ("12/10" in snapshot()) == (level == "Repeatable Read")
        return
    dirty = case == "Dirty"
    write = (
        "insert into stock values (4,3)"
        if case == "Phantom"
        else "update stock set qty=3 where id=1"
    )
    if dirty:
        execute(0, "update stock set qty=9 where id=1")
        emit("A writes 9 · pending", "UPDATE stock SET qty=9 WHERE id=1")
    else:
        show("A", execute(0, read))
    sql = read if dirty else write
    with ThreadPoolExecutor() as pool:
        f = pool.submit(execute, 1, sql)
        while not f.done():
            if (
                mysql
                and execute(
                    2,
                    f"select count(*) from performance_schema.data_lock_waits where requesting_thread_id=(select thread_id from performance_schema.threads where processlist_id={db[1].connection_id})",
                )[0][0]
            ):
                break
        blocked = not f.done()
        if blocked:
            emit("B waits for A", sql, ["B → A"])
        if dirty:
            if not blocked:
                show("B", f.result())
            execute(0, "rollback")
            emit("A rolls back", "ROLLBACK")
            if blocked:
                show("B", f.result())
        else:
            if blocked:
                show("A", execute(0, read))
                execute(0, "commit")
                emit("A releases", "COMMIT")
            f.result()
            execute(1, "commit")
            emit("B commits", write + "; COMMIT")
            if not blocked:
                show("A", execute(0, read))
                execute(0, "commit")
            show("New transaction", execute(0, read))


def record(case, level="", locking=False):
    global db, frames
    frames = []
    with ExitStack() as stack:
        name = "trial_" + uuid.uuid4().hex
        if mysql:
            import mysql.connector as connector

            db = [
                stack.enter_context(
                    closing(
                        connector.connect(
                            **(
                                {"unix_socket": os.environ["MYSQL_SOCKET"]}
                                if os.getenv("MYSQL_SOCKET")
                                else {
                                    "host": "mysql",
                                    "password": os.environ["MYSQL_TEST_PASSWORD"],
                                }
                            ),
                            user="root",
                            autocommit=True,
                        )
                    )
                )
                for _ in range(3)
            ]
        else:
            import psycopg

            globals()["psycopg"] = psycopg
            dsn = os.environ["INTERLEAVE_TEST_DSN"]
            assert psycopg.conninfo.conninfo_to_dict(dsn)["dbname"].startswith(
                "interleave"
            )
            db = [
                stack.enter_context(psycopg.connect(dsn, autocommit=True))
                for _ in range(3)
            ]
        version = execute(2, "select version()")[0][0].split()[0 if mysql else 1]
        assert version.startswith("8.4." if mysql else "16.")
        execute(2, "create schema " + name)
        try:
            for i in range(3):
                execute(i, ("use " if mysql else "set search_path to ") + name)
                execute(
                    i,
                    (
                        "set innodb_lock_wait_timeout=6"
                        if mysql
                        else "set statement_timeout=6000"
                    ),
                )
            if isinstance(case, tuple):
                bank(*case)
            else:
                stock(case, level, locking)
        finally:
            for i in range(2):
                db[i].close()
            execute(2, "drop schema " + name + ("" if mysql else " cascade"))
        label = ("MySQL " if mysql else "PostgreSQL ") + version
        runs[
            (
                case[-1] + " · " + "AB"[case[2]] + " first · " + str(case[0])
                if isinstance(case, tuple)
                else case + " · " + level + (" · Locking" if locking else "")
            )
            + " · "
            + label
        ] = frames


def execute(i, sql):
    with db[i].cursor() as c:
        c.execute(sql)
        return c.fetchall() if c.description else []


kind = sys.argv[1]
mysql = False
if kind == "transfers":
    for mode in ["Cycle", "Wait", "Ordered", "Serial"]:
        for p in range(2):
            record((101, 202, p, 1 - p, mode))
    record((303, 404, 1, 0, "Cycle"))
elif kind == "inventory":
    for mysql in [False, True]:
        for case in ["Dirty", "Reread", "Phantom"]:
            for level in [
                "Read Uncommitted",
                "Read Committed",
                "Repeatable Read",
                "Serializable",
            ]:
                record(case, level)
        if mysql:
            record("Dirty", "Read Committed", True)
        else:
            for level in ["Repeatable Read", "Serializable"]:
                record("Capacity", level)
elif kind == "sqlite-wal":
    for case in ["Snapshot", "Stale write", "Single writer"]:
        frames = []
        with tempfile.TemporaryDirectory() as tmp, ExitStack() as stack:
            a, b, o = [
                stack.enter_context(
                    closing(
                        sqlite3.connect(tmp + "/db", timeout=0.1, isolation_level=None)
                    )
                )
                for _ in range(3)
            ]
            assert a.execute("pragma journal_mode=wal").fetchone() == ("wal",)
            a.executescript(
                "create table stock(qty int);insert into stock values(5);begin"
            )
            read = "select qty from stock"
            observe = lambda: "P1 = " + str(o.execute(read).fetchone()[0])

            def see():
                v = a.execute(read).fetchone()[0]
                emit(f"A reads {v}", read)
                return v

            assert see() == 5
            write = "update stock set qty=3"
            if case == "Single writer":
                a.execute(write)
                emit("A writes 3 · pending", write)
            else:
                b.execute(write)
                emit("B commits", write)
                assert see() == 5
            if case != "Snapshot":
                try:
                    (a if case == "Stale write" else b).execute(write)
                except sqlite3.OperationalError as err:
                    assert err.sqlite_errorcode == (517 if case == "Stale write" else 5)
                    emit(err.sqlite_errorname + " " + str(err.sqlite_errorcode), write)
                else:
                    raise AssertionError
            a.execute("rollback")
            emit("A releases snapshot", "ROLLBACK")
            if case == "Single writer":
                b.execute(write)
                emit("B retries", write)
            assert see() == 3
        runs[case + " · SQLite " + sqlite3.sqlite_version + " WAL"] = frames
assert len(runs) == {"transfers": 9, "inventory": 27, "sqlite-wal": 3}[kind]
out = Path("src/data/" + kind + ".json")
if "--save" in sys.argv:
    candidate = Path(tempfile.mkdtemp(prefix="taalmel-")) / out.name
    candidate.write_text(json.dumps(runs, ensure_ascii=False))
    print("Candidate for independent review", candidate)
else:
    saved = json.loads(out.read_text())
    import re

    def normalize(name):
        return re.sub(r"(?<= )[0-9]+(?:[.][0-9]+){1,2}(?= WAL$|$)", "version", name)

    assert list(map(normalize, saved)) == list(map(normalize, runs))
    saved = dict(zip(runs, saved.values(), strict=True))
    for k, v in runs.items():
        assert saved[k] == v or (k.startswith("Cycle") and saved[k][:4] == v[:4])
print(kind, len(runs))
