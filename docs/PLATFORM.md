# Platform reference

[Documentation](README.md) · [Build instructions](DEVELOPMENT.md) · [Teaching guide](TEACH.md)

## Practice

[Build the app](DEVELOPMENT.md#build-an-offline-copy) before testing these routes. Use the server path after the origin or append the offline query to `Taalmel.html`.

| Destination         | Server path                                       | Offline query                          |
| ------------------- | ------------------------------------------------- | -------------------------------------- |
| Lab menu            | `/labs`                                           | `?page=labs`                           |
| Ticket wait         | `/lab/last-ticket/v1?order=ABAB&mode=lock&step=2` | `?order=ABAB&mode=lock&step=2`         |
| Transfer wait       | `/lab/transfers/v1?run=0&step=3`                  | `?page=lab/transfers/v1&run=0&step=3`  |
| Alternate challenge | `/challenge/inventory/v1?case=m7`                 | `?page=challenge/inventory/v1&case=m7` |
| Delivery simulator  | `/simulation`                                     | `?page=simulation`                     |
| Teacher projection  | `/teach`                                          | `?page=teach`                          |

Challenge IDs are `last-ticket`, `transfers`, `inventory`, `delivery` and `sqlite-wal`. Omit the case parameter for the initial questions. Ticket orders use two As and two Bs. Modes are `plain`, `lock` and `guard`. Steps range from 0 to 4.

Serve the contents of `dist/` at the site root. Pass through assets, API requests and real directory entries before any SPA rewrite. Preserve queries. The connected deployment serves dist and the API from one origin. Offline practice does not submit results. The classroom screen on a static host requires a connected server.

### Exercise sequence

- Set the ticket order to ABAB and finish with two receipts. Switch to the row lock at turn 2 and inspect B.
- In Transfers, wait at turn 3. B can act. At turn 4 both edges exist. Read the observed victim, survivor and new attempt. At turn 8 verify ₹900 and ₹800. Choose Ordered to prevent the reverse edge.
- In Inventory compare Dirty at Read Uncommitted on MySQL and PostgreSQL. InnoDB showed 9 and PostgreSQL showed 5. Both returned to 5 after rollback. Compare P4 in Phantom and the two Capacity runs. PostgreSQL Serializable rejected the second reservation, leaving four places.
- In Delivery retry R17 with its original payload after losing the reply. Contrast a new ID and a conflicting payload. Try a worker restart and a partition.
- In SQLite compare the existing snapshot with a fresh read. Switch to Hindi before revealing the stale write. Use Teach to print the questions or reveal them individually.

### Data contracts

The original ticket recording and v1 export are unchanged. New run indices follow the checked-in catalogue order. Preserve order and content for v1. New file exports are canonical JSON with exportVersion 2, lesson, version, source, run name and zero-based step. The importer requires an exact canonical match within 2048 bytes. Share the file itself across devices for offline use.

The simulation starts with two units for the lost reply and crash, one for a partition. One ordered event advances one logical tick. The model has no real network, unbounded retry or random delays. Eleven guided branches use R17. Open `/simulation` for the interactive model. Start with Send, Commit, Lose reply and Retry original. Rewind and use Retry new ID to compare stock. The worker and partition stories have separate legal actions. The seed selects an ID from 1 to 99. Only one action occurs per tick. Delay consumes one tick. The simulation stops at 32 ticks or a terminal state. A new decision after rewind discards the old suffix.

The model query and file contain the canonical array `[1,"Reply",17,["Send","Commit","Lose reply"],3]`. The decoder rejects unknown transitions, extra fields, invalid cursors and files over 1500 bytes. The public model is separate from graded tasks, which only accept pinned decisions.

Recorded comparisons use an ordered alignment of request labels. A missing event gets a gap. Compare `/lab/inventory/v1?run=0&step=2&compare=17` to inspect a waiting reader. The scrubber traverses the aligned checkpoints. A recording download exports the selected primary run at the corresponding local cursor. A copied link preserves the comparison. Same-key replay returns the previous result. An acknowledgement and the durable effect are separate events. Replicas can give conflicting promises.

Each practice set has nine yes/no decisions. The prediction is worth two points. Three diagnosis questions, three repair questions and two transfer questions award one each. A skip earns zero. Mastery requires eight overall and both transfer answers. Local practice is formative. The connected grader checks ordered decisions against a snapshot of the assigned question set. The public practice keys are discoverable. Do not use these cases for a secure exam.

## Recording

Use disposable PostgreSQL 16 and MySQL 8.4 instances. The lab connection needs schema creation privileges. MySQL uses a private Unix socket with a local root account on an isolated instance or the ephemeral mysql service in CI. Never supply a production socket. Run from the checkout root.

```sh
python3.12 -m venv .venv
. .venv/bin/activate
pip install -r classroom/requirements.txt
export INTERLEAVE_TEST_DSN='host=localhost dbname=interleave_test'
export MYSQL_SOCKET=/path/to/disposable/mysql.sock
npm run verify:db
npm run verify:bank
npm run verify:inventory
npm run verify:sqlite
npm run test:simulation
npm run check:locales
npx playwright install chromium
npm run test:offline
```

In PowerShell use `py -3.12 -m venv .venv`, `.venv/Scripts/Activate.ps1` and `$env:INTERLEAVE_TEST_DSN='host=localhost dbname=interleave_test'`. Use the same syntax for other environment variables. Use Linux or WSL for the private MySQL socket. Stop development servers with Ctrl+C. Remove only the disposable databases created for this exercise when done.

The recording commands compare fresh observations to approved fixtures. Use `python lab/measure.py transfers --save` for a candidate in a new temporary directory. Substitute inventory or sqlite-wal as needed. Review the SQL and barriers in lab/measure.py, compare each observation and confirm the engine version before copying any candidate to src/data. Approve changed bytes deliberately in lab/approved.json and run the trace checker. Version any incompatible change. Digests detect changes to the reviewed files. They cannot establish the correctness of a new recording.

Transfers use two transactions and a third observer. A future issues the blocked SELECT FOR UPDATE. The observer queries pg_blocking_pids for each direction before the abort, then checks the business transfer row and balances. Amounts use integer paise. A business transfer row records the direction and amount. The remeasurement checks exactly two signed postings per committed ID and attempt against the observer balances. The recorder stops after two retries. Inventory uses explicit transactions, ordered ID predicates and an independent committed read. The blocked InnoDB request is checked against performance_schema.data_lock_waits. PostgreSQL serializable retries the entire capacity decision after 40001. SQLite uses temporary WAL files, a 100 ms busy bound and private connections. Stale promotion returned 517 and writer contention returned 5.

## Classroom

For local testing only, [build the frontend](DEVELOPMENT.md#build-an-offline-copy), install Python 3.12 and PostgreSQL 16, then prepare a Python environment from the repository root. You can reuse the environment from the recording section. The classroom does not require MySQL.

```sh
python3.12 -m venv .venv
. .venv/bin/activate
python -m pip install -r classroom/requirements.txt
```

Use a separate empty PostgreSQL database starting with `classroom_` and a dedicated owner. The integration test requires the DSN to end in `_test`. The application does not load .env automatically. Set variables in the server process only.

```sh
export CLASS_DSN='host=localhost dbname=classroom_test'
export LOCAL_HTTP=1
flask --app classroom.service migrate
flask --app classroom.service educator
flask --app classroom.service run --port 5099
```

Visit http://127.0.0.1:5099/classroom. In another terminal with the same environment run `npm run test:classroom` for the migration and API suite, then `node scripts/connected.mjs` for separate teacher and learner contexts with generated credentials. This creates synthetic records. Restart the server with the same database for persistence. Keep LOCAL_HTTP unset outside loopback. The Flask development server is for local testing. The shared rate limiter requires the latest schema.

Run `flask --app classroom.service seed` only in an isolated database ending in `_test`. It creates an educator and a learner with generated credentials and prints them in the local terminal. Do not redirect that output to shared logs. After each schema change run migrate again.

From the teacher view choose the initial or transfer case, language, hint availability and result release. An assignment link opens `/assignment/<id>` after sign-in. The server stores the selected translations, key and rubric inputs. The same learner can return after an interruption. To review progression, publish the other variation in the same class. The comparison uses first scores from learners present in both tasks. A hint removes that attempt from the independent prediction denominator. Manual release hides scores, breakdown and comments from the learner. The teacher can also inspect the most common missed decision and open a public checkpoint with no class information in its URL.

Run `npm run test:connected` against the loopback server. It completes both attempts using synthetic users, including Hindi prompts, hint use, reconnect, manual release, an anonymous replay and matched learners. Use `npm run test:parity` to compare both graders on every binary answer vector and the all-skip vector of each form. Use `npm run test:journeys` after building to check file-based fault branches and language switching.

Use POST with JSON, a session cookie and the X-Taalmel header set to 1. Cross-origin clients are not enabled. For example POST /api/v1/create with `{"title":"Transactions"}` returns `{}`. POST /api/v1/home with `{}` returns the current identity and authorized rooms. Register creates a learner. Login rotates an eight-hour session. Invite rotates a class code for 24 hours. Assign snapshots current members, questions, deadline, attempt cap and result visibility. Answer accepts a task number, nonce and growing answer prefix. Submit accepts the identical complete record and returns a receipt number. An identical retry reuses that receipt. Only the teacher can release scores, add feedback or export CSV. A 400 indicates invalid input, 401 requires login, 403 indicates denied access, 409 indicates conflict, 429 requires waiting and 503 indicates a temporary service failure. The home response is unpaginated. For bounded access to the report, POST /api/v1/report with `{"cid":1,"after":0,"limit":25}`. Each page returns rows and a next cursor. Stop at null. Limits range from 1 to 100.

Removing membership revokes access while retaining work. Archive hides the class and retains all records. Permanent deletion of an active class requires confirmation and cascades through its assignments, decisions and attempts. Accounts remain. There is no automatic retention period. Use synthetic data only.

## Connected service hardening

After installing the pinned classroom dependencies, run the migration again against the isolated classroom database. It adds shared request counters and expiry indexes. To reproduce the connected test locally, set `LOCAL_HTTP=1` and leave `CLASS_HOSTS` at its loopback default. Run `waitress-serve --listen=127.0.0.1:5099 --call classroom.service:create_app`. Stop it with Ctrl+C.

For a future HTTPS installation, keep Waitress on a private loopback socket behind a TLS terminator. Unset `LOCAL_HTTP`, set `CLASS_HOSTS` to the exact hostname and preserve the original Host header. Reject plain HTTP at the proxy. Only trust a proxy that overwrites forwarded headers. For a single trusted proxy on 127.0.0.1, add `--trusted-proxy=127.0.0.1 --trusted-proxy-count=1 --trusted-proxy-headers="x-forwarded-for x-forwarded-proto"` to the Waitress command before the app name. Verify the client address at the service before inviting a class. A shared NAT or missing forwarding can combine unrelated users into one rate limit.

Login, registration and joining each allow 20 requests per client address per one-minute window. Each operation stores its own counter in PostgreSQL. Requests count even if authentication fails. The next limited operation removes expired counters. Session cookies expire after eight hours. Sign-out revokes the session and clears the cookie. Successful login removes expired session rows. For idle systems, schedule the following cleanup under the dedicated classroom database role in accordance with the site's privacy policy.

```sql
DELETE FROM request_limits WHERE expires <= now();
DELETE FROM sessions WHERE expires <= now();
```

Before accepting real users, verify certificate renewal, origin restrictions, backup restoration, retention, log redaction and rate limits under classroom load. Keep the database private. Store credentials outside Git and avoid request or response body logs. Archive and deletion do not remove accounts or existing backups. Define a retention period for these separately. Run a migration on a restored copy first. If it fails, stop the new workers and use the last verified service and matching database backup. No live infrastructure was changed in this exercise.

After migration, `python -m classroom.verify_tls` exercises registration, session use, logout and revocation on an isolated loopback HTTPS listener. It requires OpenSSL on PATH and a classroom DSN ending in `_test`. The ephemeral test certificate is trusted only by this client. This checks the application cookie and header policy, independent of any future reverse proxy.
