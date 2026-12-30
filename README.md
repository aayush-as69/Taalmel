# Taalmel · तालमेल

**Can you sell the last ticket twice?**

There’s one ticket left. A checks the count. Before A can pay, B checks too. Both see one. When both checkouts finish, the counter says zero. How many people have a receipt?

Taalmel lets you change the order of four requests and watch what PostgreSQL did. The timeline replays real transactions recorded on PostgreSQL 16.2 at Read Committed. The lesson runs locally without a login, API key or running database.

![Opening puzzle with two buyers and four pending requests](docs/screenshots/opening-1440.png)

## Play in a minute

If you have the standalone **Taalmel.html**, download it and open it in a browser with JavaScript enabled. It includes the app, fonts and recording. Some file previews block scripts. Open the downloaded file in a full browser for the interactive version.

1. Start with **AABB** and **Plain read**. The first appearance of a letter checks stock, the second requests checkout. Guess one or two bookings and play. A gets the only receipt.
2. Choose **Swap steps 2 and 3**. Now B checks before A finishes. The player keeps turn 1, removes the abandoned receipts and switches to **ABAB**. Play the changed order or press the double arrow to run to the end.
3. Check the ledger. Both buyers wrote zero from the same earlier read of one. **Two receipts** break the rule that stock plus committed bookings must equal one.
4. Select **Row lock** and inspect turn 2. B waits for A. Select **Guarded write** and run to the end. Both buyers saw one, but only the successful conditional update earned a booking.
5. Select **ABBA** from the order menu. Press **Run to end**. Switch between both fixes at turn 4. Open **Why did this happen?** to inspect the statements and ordered events.

The pencil opens a manual order builder. Tab to a control and press Enter or Space to use it. The numbered turns let you jump in either direction. The bottom panels appear after a completed attempt and offer a hint, a shortest path, all 18 results and the ABBA challenge.

## Run the source

Use Node.js 24 with npm. Start inside the extracted `Taalmel` folder. These commands work in PowerShell, macOS Terminal and Linux shells.

```sh
npm ci
npm run dev
```

Open the local address Vite prints, usually [http://localhost:5173](http://localhost:5173). Press Ctrl+C to stop the long-running server. To try the production build, run the following commands.

```sh
npm run build
npm run preview
```

Open [the local preview](http://localhost:4173) or [B waiting for A at turn 2](http://localhost:4173/lab/last-ticket/v1?order=ABAB&mode=lock&step=2). The preview keeps running until Ctrl+C. Stop it before the browser tests so they can start their own server on port 4173.

The build produces two alternatives.

- `portable/Taalmel.html` is a standalone offline copy. The share dialog gives a relative path so local directory names stay private. To reproduce the selection in another offline copy, append the query beginning with `?` to that file's address.
- `dist/` is the static site. Serve its contents at the origin root with directory index support. The build generates `lab/last-ticket/v1/index.html` and `404.html`. On a host with rewrites, serve real assets first and route unmatched lesson paths to `/index.html`, retaining the query. Unknown versions produce a recovery message. Make only `dist/` public. The Python tools and tests stay outside the website.

### Run the checks

```sh
npm run lint
npm run format:check
npm run check:traces
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

- Lint runs ESLint with zero warnings allowed. `npm run format` applies Prettier. The original recording is excluded from formatting.
- Fixture checks validate the recording and its shared prefixes. `npm test` runs the pure JavaScript and React tests once. The build runs the fixture check again.
- Install the Playwright browser once after installing dependencies. Linux CI uses `npx playwright install --with-deps chromium`. Set `TAALMEL_CHROMIUM_PATH` only when testing with a locally provisioned Chromium executable. Playwright starts and stops the production preview. Failure traces and screenshots go to `test-results/`.
- Python 3.12 can run `python lab/check_reference.py`, `python lab/replay.py ABBA` and `python -m unittest discover -s tests/python -v` without a database driver. On Windows, `py -3.12` can replace `python`, and on macOS or Linux use `python3.12` if needed.
- **Optional fresh measurement** requires Python 3.12, the pinned psycopg driver and a disposable PostgreSQL 16 database. Follow [the PowerShell and macOS/Linux instructions](docs/EXPERIMENT.md) to create an isolated instance, install `lab/requirements.txt` and set `INTERLEAVE_TEST_DSN`. Activate that virtual environment and run `npm run verify:db`. This checks three repetitions and verifies cleanup after a real blocked-query error. Ordinary builds and playback have no database dependency.

## What the recordings show

Each cell names the buyers with a committed booking. Every final inventory count is zero.

| Order | Plain read | Row lock | Guarded write |
| ----- | ---------- | -------- | ------------- |
| AABB  | A          | A        | A             |
| ABAB  | A + B      | A        | A             |
| ABBA  | A + B      | A        | B             |
| BAAB  | A + B      | B        | A             |
| BABA  | A + B      | B        | B             |
| BBAA  | B          | B        | B             |

In **ABBA**, A locks the row first. B's read waits and the runner queues B's finish. On turn 4, A commits, B's read resumes with zero and B skips the booking. With the guard, both read one. B updates first on turn 3 and A's update returns no row on turn 4. Both repairs conserve stock, and neither promises fairness.

Four plain orders oversell in this model. That fraction describes the six schedules tested. A production failure rate would also depend on timing and workload. Each finish groups a possible write, a possible insert and the commit. The experiment does not schedule individual statements inside that group.

| Recorded state    | Phone                                       | Desktop                                       |
| ----------------- | ------------------------------------------- | --------------------------------------------- |
| Normal checkout   | [390 px](docs/screenshots/normal-390.png)   | [1440 px](docs/screenshots/normal-1440.png)   |
| Two receipts      | [390 px](docs/screenshots/oversold-390.png) | [1440 px](docs/screenshots/oversold-1440.png) |
| Waiting at turn 2 | [390 px](docs/screenshots/waiting-390.png)  | [1440 px](docs/screenshots/waiting-1440.png)  |
| Guarded update    | [390 px](docs/screenshots/guarded-390.png)  | [1440 px](docs/screenshots/guarded-1440.png)  |

## Implementation

| Location                                                          | Responsibility                                                                                                                                                                                                                               |
| ----------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [lab](lab/)                                                       | Two independent buyer sessions run scheduled requests. An autocommit observer checks lock blockers and reads committed inventory and bookings after each turn. The original Interleave experiment supplied the v1 recording.                 |
| [Canonical recording](public/traces/last-ticket-v1.json)          | One immutable source for the website, offline build and Python replay. The recorder compares three executions before retaining each run.                                                                                                     |
| [Engine](src/engine/)                                             | Validates JSON, requests, events and observer snapshots, indexes by strategy and order, and reconstructs each visible prefix. A breadth-first search tests legal adjacent swaps from left to right and reconstructs a shortest failure path. |
| [Player](src/app/)                                                | A reducer controls cursor, predictions and branching. Old timer callbacks are rejected after navigation or edits. Ticks replace browser history while deliberate experiment changes push entries.                                            |
| [Lesson](src/lessons/ticket.js) and [components](src/components/) | React and JSX render the ledger, two lanes, SQL inspector, comparison, graph and transfer question. Local fonts, original SVG art and plain CSS support both appearances and reduced motion.                                                 |

The shared route is `/lab/last-ticket/v1?order=ABAB&mode=lock&step=2`. Omitted options default to `AABB`, `plain` and `0`. Accepted modes are `plain`, `lock` and `guard`. Turn numbers run from 0 to 4. Unknown, duplicated and malformed parameters show a warning and reset the selection. Predictions stay in memory. Only the theme preference uses local storage.

**Download JSON** exports one complete four-turn run, a separate visible cursor, recording metadata and `exportVersion: 1`. The pure `importReplay` helper checks it against the recording before returning an order, mode and step. The web interface has no file upload or SQL execution feature. The [round-trip tests](tests/unit/discovery.test.js) exercise every selected frame.

React, React DOM, Scheduler, Lucide and the bundled font families include their notices in the standalone file and in `dist/THIRD-PARTY-NOTICES.txt`.

## 60-second interview demo

| Time   | Action and explanation                                                                                                                                                |
| ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0–10s  | Play AABB. “Two people want the last ticket. A finishes first, so B sees zero.”                                                                                       |
| 10–22s | Swap the middle turns and play ABAB. “Both read one, both wrote zero. The counter looks fine, but we issued two receipts.”                                            |
| 22–35s | Choose Row lock and inspect turn 2. “B waits for A. The observer actually checked which connection was blocking B.”                                                   |
| 35–48s | Select ABBA, finish, then switch to Guarded write. “A wins by locking first. With the condition in the update, B wins by writing first.”                              |
| 48–60s | Open the matrix, pick a serial plain result, then reveal the shortest path. “One adjacent swap breaks this schedule. I can share the exact turn or export its trace.” |

## Evidence and next steps

- [Experiment and reproduction guide](docs/EXPERIMENT.md)
- [Verification results and limitations](docs/VERIFICATION.md)
- [Five-student GCET pilot worksheet](docs/PILOT.md)
- [Future lessons and regression test proposal](docs/ROADMAP.md)
- [CI jobs for the browser and PostgreSQL](.github/workflows/ci.yml)
