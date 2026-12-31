<h1 align="center">
  <img src="public/mark.svg" alt="" width="38" />
  Taalmel · तालमेल
</h1>

<p align="center">
  <strong>Can you sell the last ticket twice?</strong><br />
  Reorder four requests, replay a real PostgreSQL race, and see which buyer gets a receipt.
</p>

<p align="center">
  <a href="https://github.com/aayush-as69/Taalmel/actions/workflows/ci.yml"><img src="https://github.com/aayush-as69/Taalmel/actions/workflows/ci.yml/badge.svg?branch=main" alt="Verify Taalmel on main" /></a>
</p>

<p align="center">
  <a href="#quick-start">Quick start</a> &nbsp;·&nbsp;
  <a href="#60-second-demo">60-second demo</a> &nbsp;·&nbsp;
  <a href="#results">Results</a> &nbsp;·&nbsp;
  <a href="#how-it-works">How it works</a> &nbsp;·&nbsp;
  <a href="#verification">Verification</a>
</p>

![Taalmel’s landing page with one ticket, two confirmed receipts and a four-turn puzzle](docs/screenshots/landing-1440.png)

<p align="center">
  <a href="docs/screenshots/landing-390.png">Mobile view</a> &nbsp;·&nbsp;
  <a href="docs/screenshots/how-1440.png">Walkthrough</a> &nbsp;·&nbsp;
  <a href="docs/screenshots/experiment-1440.png">Experiment</a> &nbsp;·&nbsp;
  <a href="docs/screenshots/opening-1440.png">Lab</a> &nbsp;·&nbsp;
  <a href="docs/screenshots/oversold-1440.png">Two receipts</a> &nbsp;·&nbsp;
  <a href="docs/screenshots/waiting-1440.png">Blocked transaction</a> &nbsp;·&nbsp;
  <a href="docs/screenshots/explore-1440.png">SQL and event log</a>
</p>

## Taalmel 2.0 development branch

Run `npm ci`, `npm run build`, then `npm run preview` and open `/labs`. Choose Transfers, step to the first wait and decide whether B can still run. Advance once to see the cycle. Finish, check both transfers and try Ordered. Also explore transaction isolation, delivery failures and SQLite WAL. Use `/teach` for projection or `portable/Taalmel.html` for offline practice.

![Recovered transfer ledger](docs/screenshots/full-ledger.png)

[Setup and contracts](docs/PLATFORM.md) · [Verification](docs/VERIFICATION.md) · [Banking pilot](docs/BANK-PILOT.md) · [Open work](docs/BUILD-STATUS.md)

The optional Flask service uses a dedicated PostgreSQL database. Keep this development build on synthetic data. English and Hindi question sets cover five topics. The [bilingual review sheet](docs/HINDI-REVIEW.md) and [GCET facilitator guide](docs/BANK-PILOT.md) are ready for independent review. See [connected service hardening](docs/PLATFORM.md#connected-service-hardening) before running the classroom. Use `/simulation` to inject faults or replay saved decisions. Use `/challenge/last-ticket/v1` for ticket practice. The original ticket walkthrough follows.

## Quick start

Use Node.js 24 and npm. The browser plays back recorded transactions, so you can explore every outcome without a database, API key or account.

```sh
git clone https://github.com/aayush-as69/Taalmel.git
cd Taalmel
npm ci
npm run dev
```

Open [Taalmel](http://localhost:5173) and choose **Play the race** to make a prediction or **Watch replay** to see both buyers check out. **How it works** lets you swap the middle turns. In **Experiment**, choose any of six orders, inspect the SQL or open a strategy card to see its final turn in the lab.

Jump straight to [the moment B gets blocked](http://localhost:5173/lab/last-ticket/v1?order=ABAB&mode=lock&step=2) on Vite’s default port. If the port is busy, use the address Vite prints.

**Want to play offline?** Run `npm run build` and open `portable/Taalmel.html` in a browser. The file includes the app, fonts and all 18 runs.

## 60-second demo

Each buyer appears twice. Their first letter means **check stock** and their second means **finish checkout**.

| Time   | Try this                                                               | Watch for                                               |
| ------ | ---------------------------------------------------------------------- | ------------------------------------------------------- |
| 0–10s  | Play `AABB` with **Plain read**.                                       | A gets a receipt. B sees zero.                          |
| 10–22s | Swap turns 2 and 3 to make `ABAB`. Play again.                         | Both buyers read one. Both write zero and get receipts. |
| 22–35s | Choose **Row lock** and jump to turn 2.                                | B waits while A holds the row.                          |
| 35–48s | Select `ABBA`, press **Run to end**, then switch to **Guarded write**. | The winner changes from A to B.                         |
| 48–60s | Open **Why did this happen?** and select **Share replay**.             | Inspect the exact SQL and share the selected turn.      |

**Why does the stock counter look right?** Both buyers calculated `1 − 1` from their own earlier read. Each wrote the same zero and committed a separate booking. The ledger exposes the broken rule.

> Tickets left + committed bookings must equal one.

## Results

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

## How it works

The [Python recorder](lab/interleave.py) runs two buyer sessions on **PostgreSQL 16.2** at **Read Committed**. A third connection identifies blocked sessions with `pg_blocking_pids` and reads committed stock and bookings after each turn.

The original Interleave lab ran each combination of order and strategy three times. The 54 executions produced [18 reproducible runs](public/traces/last-ticket-v1.json). A [fresh local measurement](docs/VERIFICATION.md#fresh-postgresql-measurement) matched all 72 recorded turns.

| Component                                    | What it does                                                                                             |
| -------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| [JavaScript engine](src/engine/recording.js) | Checks events, observer snapshots and shared turns before playback.                                      |
| [Schedule search](src/engine/search.js)      | Uses breadth-first search to find the fewest adjacent swaps that cause an oversale.                      |
| [React player](src/app/)                     | Lets you predict, rewind and branch. Changing the order keeps only the shared turns.                     |
| [Replay format](src/engine/replay.js)        | Stores order, strategy and turn in the URL. JSON exports include the complete run and the selected turn. |

<details>
<summary><strong>Share a replay or host the static build</strong></summary>

`/lab/last-ticket/v1?order=ABAB&mode=lock&step=2` opens turn 2. Use any order in the table, `plain`, `lock` or `guard`, and a step from 0 to 4. Offline, append just the query string to another copy of `Taalmel.html`.

```sh
npm run build
npm run preview
```

Open [the production preview](http://localhost:4173). Stop it before running Playwright, which starts its own server on port 4173.

Publish only `dist/` at the origin root. The build includes a directory index for the lesson, a 404 page and third-party notices. On hosts that require a rewrite, serve real assets first and pass unmatched lesson paths to `/index.html` with the query intact.

</details>

## Verification

The [local verification report](docs/VERIFICATION.md) covers **93 automated tests**, browser layouts from 320 to 1920 pixels, keyboard navigation and offline playback. [GitHub Actions](.github/workflows/ci.yml) runs the browser and PostgreSQL checks separately on pushes and pull requests.

<details>
<summary><strong>Run the JavaScript and browser checks</strong></summary>

After `npm ci`, run the following from the repository root.

```sh
npm run lint
npm run format:check
npm run check:traces
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

The browser suite uses Chromium. Install it once per Playwright version. On Linux, use `npx playwright install --with-deps chromium` if system dependencies are missing. Run `npm run format` to apply Prettier.

</details>

<details>
<summary><strong>Replay ABBA in Python or repeat the database experiment</strong></summary>

Python 3.12 can inspect the recording without a database driver.

```sh
python lab/check_reference.py
python lab/replay.py ABBA
python -m unittest discover -s tests/python -v
```

Use `py -3.12` on Windows or `python3.12` on macOS and Linux if needed.

For a fresh measurement, follow the [experiment guide](docs/EXPERIMENT.md) to install the pinned driver and set `INTERLEAVE_TEST_DSN` for a disposable PostgreSQL 16 instance. Run `npm run verify:db` in the activated environment to compare all three repetitions and test cleanup after a blocked query fails.

</details>

---

[Experiment guide](docs/EXPERIMENT.md) · [Screenshots](docs/screenshots/) · [Student pilot](docs/PILOT.md) · [Roadmap](docs/ROADMAP.md)
