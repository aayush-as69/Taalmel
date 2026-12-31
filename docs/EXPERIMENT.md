# The last ticket on PostgreSQL

Both buyers can finish with a receipt even when the inventory row says zero. The count in that one row cannot tell us whether the checkout kept its promise. We need the committed bookings too.

## What the application replays

The browser and the terminal share [one recording](../public/traces/last-ticket-v1.json) from the original Interleave lab. It contains 18 cases measured on PostgreSQL 16.2 at Read Committed. The lab stored a single copy of each case after three identical repetitions. No database connection is made during playback.

From the repository root, use Python 3.12 to inspect the fixture without installing a driver. On Windows, `py -3.12` can replace `python`.

```sh
python lab/check_reference.py
python lab/replay.py AABB
python lab/replay.py ABBA
python lab/replay.py ABBA --strategy guard
python -m unittest discover -s tests/python -v
```

The [checker](../lab/check_reference.py) tests the fixture independently of the JavaScript player. It rejects duplicate JSON keys, including equivalent Unicode escapes. It checks each request, each ordered event, committed receipts and stock, and agreement between orders that share a prefix within a strategy. A valid recording contains four intentional oversales.

## What counts as a turn

Each buyer's first letter requests a stock check. Their second letter requests a finish. For this experiment a finish groups the possible update, possible insert and commit. The scheduler does not interleave individual SQL statements inside a finish. The six orders exhaust this model of two buyers with two actions each. The observed fraction of broken orders is not an estimate of production failure probability.

The [recorder](../lab/interleave.py) opens two buyer connections with explicit Read Committed transactions. Each case starts with a single inventory row and no bookings. Two constraints help isolate the failure. The inventory must stay nonnegative, and each buyer may book only once.

A third connection uses autocommit. After each turn and any work released by it, this observer reads the stock and all committed buyers in one statement. It sorts buyer IDs in `confirmed`. Read `events` for the order of effects. Only a committed booking produces a receipt.

```sql
SELECT remaining, ARRAY(SELECT buyer FROM bookings ORDER BY buyer)
FROM inventory WHERE id = 1;
```

Test both conditions at each snapshot.

```text
remaining >= 0
remaining + number of committed bookings = 1
```

The characterization test expects the known plain checkout bug. A checkout that makes two promises for one ticket violates the business rule even when its recording passes verification.

## Three strategies

### Plain read

```sql
SELECT remaining FROM inventory WHERE id = 1;
UPDATE inventory SET remaining = %s WHERE id = 1;
```

If the check returned a positive value, Python supplies `seen - 1` as the bound parameter in the second statement. With ABAB both buyers saw one, so each writes a constant zero and inserts a different buyer. Both inserts commit. Zero tickets left plus two bookings exceeds the initial capacity of one.

### Row lock

```sql
SELECT remaining FROM inventory WHERE id = 1 FOR UPDATE;
```

Hold that row until the buyer finishes. If another check blocks, a worker keeps the query in flight. The observer polls `pg_blocking_pids` with a deadline and must see the expected holder. Polling frequency never determines the winner. The runner keeps any blocked buyer's finish request in Python until the read returns.

In ABBA, a request and its effects can occur in different turns.

| Turn | Request    | Events in observed order                                         | Remaining | Receipts |
| ---- | ---------- | ---------------------------------------------------------------- | --------: | -------- |
| 1    | A checks   | A reads one and holds the row.                                   |         1 | None     |
| 2    | B checks   | B waits for A.                                                   |         1 | None     |
| 3    | B finishes | The runner queues the finish. No new SQL goes to B.              |         1 | None     |
| 4    | A finishes | A commits. B resumes with zero. B's queued finish gets sold out. |         0 | A        |

### Guarded write

```sql
UPDATE inventory SET remaining = remaining - 1
WHERE id = 1 AND remaining > 0
RETURNING remaining;
```

Keep the preliminary read to compare the same requests. Only try the write after a positive read. A returned row containing zero authorizes the booking. No returned row means `guard_miss` and no booking. A buyer whose preliminary read was already zero gets `sold_out` without attempting the write.

With ABBA both buyers initially see one. B finishes first and commits the only booking. A’s conditional update changes no row. The row lock gave A the ticket because A checked first. Those results describe this schedule and these queries, without a fairness guarantee.

## Results by request order

Every run ended with **zero tickets left**. The table shows who actually received a ticket.

|    Order     | Plain read |  Row lock  | Guarded write |
| :----------: | :--------: | :--------: | :-----------: |
|    `AABB`    |     A      |     A      |       A       |
|    `ABAB`    | **A + B**  |     A      |       A       |
|    `ABBA`    | **A + B**  |     A      |       B       |
|    `BAAB`    | **A + B**  |     B      |       A       |
|    `BABA`    | **A + B**  |     B      |       B       |
|    `BBAA`    |     B      |     B      |       B       |
| **Oversold** | **4 of 6** | **0 of 6** |  **0 of 6**   |

### Why ABBA changes the winner

**Row lock → A wins.** A checks first with `SELECT … FOR UPDATE`. B’s read blocks and the runner queues B’s checkout. When A commits on turn 4, B’s read resumes and returns zero.

**Guarded write → B wins.** Both buyers see one. B reaches checkout first on turn 3 and claims the ticket with a single statement.

```sql
UPDATE inventory
SET remaining = remaining - 1
WHERE id = 1 AND remaining > 0
RETURNING remaining;
```

A’s update returns no row, so the app skips A’s booking. Both fixes preserve stock in every recorded order. Neither guarantees fairness.

The six orders cover two buyers with two actions each. A finish groups the update, booking and commit. The experiment does not vary the order of individual statements inside that action. **Four out of six describes these schedules only.** Production odds depend on timing and workload.

## Reproduce the measurements

Use an isolated PostgreSQL 16 database whose name begins with `interleave`. The name and `INTERLEAVE_TEST_DSN` preserve compatibility with the source lab. The test role needs permission to create schemas in that database. The scripts create no database and use no credentials from the website.

If a disposable instance is already available, set `INTERLEAVE_TEST_DSN` in the current shell and skip the Docker setup below. Use an environment-specific secret store or PostgreSQL's local credential mechanisms. Keep credentials out of the repository, browser environment and output.

### Optional local Docker instance

This example uses a random password in the current shell and binds only to loopback. It starts a disposable container. Use one shell for the instance and the checks. Wait for the readiness command to report that PostgreSQL accepts connections before proceeding.

**Windows PowerShell**

```powershell
$env:POSTGRES_PASSWORD = [guid]::NewGuid().ToString("N")
docker run --rm -d --name taalmel-lab -e POSTGRES_PASSWORD -e POSTGRES_DB=interleave_lab -p 127.0.0.1:55432:5432 postgres:16
$env:PGPASSWORD = $env:POSTGRES_PASSWORD
$env:INTERLEAVE_TEST_DSN = "host=127.0.0.1 port=55432 dbname=interleave_lab user=postgres"
docker exec taalmel-lab pg_isready -h 127.0.0.1 -U postgres -d interleave_lab
```

**macOS or Linux**

```sh
export POSTGRES_PASSWORD="$(python3 -c 'import secrets; print(secrets.token_hex(24))')"
docker run --rm -d --name taalmel-lab -e POSTGRES_PASSWORD -e POSTGRES_DB=interleave_lab -p 127.0.0.1:55432:5432 postgres:16
export PGPASSWORD="$POSTGRES_PASSWORD"
export INTERLEAVE_TEST_DSN="host=127.0.0.1 port=55432 dbname=interleave_lab user=postgres"
docker exec taalmel-lab pg_isready -h 127.0.0.1 -U postgres -d interleave_lab
```

### Run the integration checks

Use a fresh output path. The recorder refuses to overwrite a file. Omit `--out` to keep the recording in a temporary directory for this verification only.

**Windows PowerShell**

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r lab/requirements.txt
.\.venv\Scripts\python.exe lab/verify_db.py --out fresh-run.json
.\.venv\Scripts\python.exe lab/check_reference.py fresh-run.json
.\.venv\Scripts\python.exe lab/replay.py ABBA --file fresh-run.json
```

**macOS or Linux**

```sh
python3.12 -m venv .venv
.venv/bin/python -m pip install -r lab/requirements.txt
.venv/bin/python lab/verify_db.py --out fresh-run.json
.venv/bin/python lab/check_reference.py fresh-run.json
.venv/bin/python lab/replay.py ABBA --file fresh-run.json
```

With the virtual environment activated, `npm run verify:db` invokes the same [integration verifier](../lab/verify_db.py). To record only, run `python lab/interleave.py --repeat 3 --out another-run.json`. Keep the recorded server version exactly as measured.

The verifier compares every frame by strategy and order, checks server metadata separately and rejects a change in semantics even if the receipt counts happen to match. A PostgreSQL 16.x patch version can differ from the packaged 16.2. The fresh result keeps its own version.

The recorder creates one randomly named schema, scopes all three connections to it and resets only the two lab tables. It bounds connection, query, idle transaction and wait times. On a handled error, it cancels the waiting query, unwinds the transactions, closes sessions and removes the schema. The verifier separately triggers a real SQL error during a confirmed wait, checks that there is no partial recording and inspects the exact test namespace from another connection. This interrupted case is separate from the 54 complete runs. A hard process kill can bypass cleanup, so use a disposable instance.

### Shut down the optional instance

Run these only for the throwaway container created above.

```powershell
docker stop taalmel-lab
Remove-Item Env:INTERLEAVE_TEST_DSN, Env:PGPASSWORD, Env:POSTGRES_PASSWORD
```

```sh
docker stop taalmel-lab
unset INTERLEAVE_TEST_DSN PGPASSWORD POSTGRES_PASSWORD
```

## Artifact boundaries and versioning

- The versioned recording contains all runs. The browser's exported replay contains one complete run plus a cursor. The Python verifier checks the full recording. A browser replay export belongs to the player’s single-run reader.
- Keep the supplied v1 evidence unchanged. Generate candidates outside `public/`. If request boundaries, isolation, event shapes or expected behaviour change, introduce a new lesson version, schema tests, route and recording together. Preserve supported older URLs.
- The website only needs its validated static recording. Keep the driver, DSN, Python tools and experimental outputs out of the public assets.

## Reading and provenance

The Python harness, replay and independent checker adapt the supplied Taalmel Build Kit, originally named Interleave. The v1 fixture preserves its original events, snapshots and metadata.

- [Read Committed semantics](https://www.postgresql.org/docs/16/transaction-iso.html)
- [Explicit and row-level locks](https://www.postgresql.org/docs/16/explicit-locking.html)
- [UPDATE and RETURNING](https://www.postgresql.org/docs/16/sql-update.html)
- [Blocking session information](https://www.postgresql.org/docs/16/functions-info.html)
- [PostgreSQL isolation test runner](https://github.com/postgres/postgres/blob/master/src/test/isolation/README)
- [AnnSetu volunteer claim tests](https://github.com/aayush-as69/AnnSetu/blob/main/tests/rescue.integration.test.js#L159)
- [FlowForge budget concurrency test](https://github.com/aayush-as69/FlowForge/blob/main/backend/tests/test_concurrency_and_recovery.py#L34)
