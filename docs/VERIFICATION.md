# Taalmel 2.0 · verification

The original FULL build started at `27791ad`. The local counts below describe that build. See [acceptance gaps](BUILD-STATUS.md). Classroom deployment, the student pilot and independent translation review remain pending.

## Hosted verification

All four jobs passed on [main at `5675cd6`](https://github.com/aayush-as69/Taalmel/actions/runs/53040712111) after [the Hindi update](https://github.com/aayush-as69/Taalmel/pull/2). This includes the signed-out Hindi practice test at 320 px. See [current workflow runs](https://github.com/aayush-as69/Taalmel/actions/workflows/ci.yml) for later revisions.

### Original platform build

GitHub Actions passed all four jobs on commit `5c6ba16` in both the [feature branch run](https://github.com/aayush-as69/Taalmel/actions/runs/52968500443) and the [pull request run](https://github.com/aayush-as69/Taalmel/actions/runs/52968521549). They covered browser and offline journeys, the original PostgreSQL recording, cross-engine experiments and the classroom service. See [pull request #1](https://github.com/aayush-as69/Taalmel/pull/1) for subsequent checks.

## Local checks

Used Linux, Node 24.22.3, Python 3.12.14 in a virtual environment, Playwright Chromium 161 and disposable databases. npm ci installed the original lockfile. The baseline had 45 Node tests, five Vitest tests and 17 Python tests. The initial browser run lacked its binary. The system browser blocked file access and a concurrent rebuild disrupted the original preview. After installing Playwright Chromium and isolating the preview, all 26 original browser checks passed.

- `npm test` passed 54 Node tests and five Vitest tests. The nine added Node tests include simulation replay, conflict handling and mastery boundaries.
- `python -m unittest discover -s tests/python -v` passed 21, including both possible victims, balanced duplicate rejection, aborted posting rejection and bounded retry exhaustion. The independent reference checker and ABBA replay also passed.
- `npm run build` checked the recording digests and produced dist and portable/Taalmel.html. Development and preview server HTTP smoke checks passed. A plain Python HTTP server returned the same entry document for all 15 directory entries.
- `npm run test:offline` used file URLs with networking disabled. It exercised local resume, an English-to-Hindi switch, a 10/10 Hindi challenge, projection and the ticket regression. The catalogue check covers ten prompt sets, interpolation markers, all recorded titles and states, and the guided and interactive simulations. It cannot judge translation quality.
- `npm run test:classroom` passed two integration tests. The deployment test checks cross-instance rate limits, expiry, denied origins, host restrictions and response headers. The classroom workflow checks assignment and reporting behavior. It uses two educators, separate classes, two learners and a nonmember. It covers ordered decisions, a fresh app instance, concurrent duplicate receipts, caps, forged scores, conflicting keys, manual release, feedback, scoped export, expired and revoked invitations, deletion and logout. The connected Chromium script uses a second browser context for the student.
- The service and PostgreSQL were restarted locally. Existing synthetic submissions remained present. No real student information was collected.

### Integrated result

All 111 tests passed after one rerun, with zero skips across Node (54), Vitest (5), Python unit tests (21), Chromium (29) and Flask integration tests (2). On the final build, `npm run test:e2e -- --timeout=120000` passed 28 checks. The 90-state ticket check reached its own 90-second timeout while other browser jobs were active. It passed in 26.4 seconds using `npm run test:e2e -- --last-failed --workers=1 --timeout=120000` with unchanged assertions and the original limit. Lint, formatting and the prompt catalogue check passed. `npm run test:journeys` and `npm run test:connected` are additional checks outside that total. Axe A and AA checks ran on the landing page, modal, ticket, new lab directory, wait, cycle, ordered transfer, inventory challenge, teacher projection and populated dashboard. The classroom script also reloaded a saved prediction, followed the common mistake link and assigned the other variation in Hindi with a hint and manual release. `npm run test:parity` checked 5,130 scoring pairs. These checks are separate from the test count.

## Local deployment checks

The connected browser script used Waitress 3.0.2 on loopback. It tested a Hindi form error at 320 px, a language switch while the error was visible and a failed sign-in. A separate `python -m classroom.verify_tls` check used a temporary HTTPS certificate and a fictional account. It verified secure, HttpOnly and SameSite cookies, expiry, logout and rejection of the revoked session. The HTTP test client and TLS check contacted only local servers.

The four workflow jobs were parsed locally and their shell blocks checked with Bash. Public certificates, proxy forwarding, NAT behavior under load and production database restoration remain unverified. See [operations](PLATFORM.md) and [review instructions](HINDI-REVIEW.md).

## Independent measurements

`npm run verify:db` used PostgreSQL 16.14 and psycopg 3.3.11. All 54 live executions matched the 72 normalized frames. Both cleanup probes passed. The original PostgreSQL 16.2 JSON was not regenerated. The ticket validator checked 18 runs and 90 states. Four plain schedules oversold. Neither repair oversold.

The following recordings were generated locally and checked again. Each count describes a case, not an automated test.

| Command                  | Evidence                                                                                 | Runs |
| ------------------------ | ---------------------------------------------------------------------------------------- | ---: |
| npm run verify:bank      | PostgreSQL 16.14, both lock orders, observed waits, deadlock, rollback, retry and ledger |    9 |
| npm run verify:inventory | PostgreSQL 16.14 and MySQL InnoDB 8.4.13, including one extra locking read               |   27 |
| npm run verify:sqlite    | SQLite 3.53.1 WAL, snapshot, busy snapshot and single writer                             |    3 |

## Inspectable evidence

The 320 px regression run caught header overflow after adding the language control. The control now lives in the compact menu. A stale English error assertion now checks both Hindi and English after a language switch. See full-landing-hi, full-ticket-hi, full-gap and full-network.

The [screenshot directory](screenshots/) includes full-wait, full-cycle, full-ledger, full-inventory, full-reply, full-wal, full-challenge, full-ticket, full-projection and full-classroom. These are actual Chromium captures. The invitation is masked. New player checks include 320, 390, 768 and 1440 CSS pixels across both themes, with reduced motion. The narrow layout was adjusted to keep the turn counter together. Ticket reflow uses 200% equivalent emulation. These checks are not a complete device, locale and screen reader matrix.

---

# Taalmel v1 verification

30 December 2026 · Local Linux release checks

The app replays a PostgreSQL recording. Database verification is a separate measurement. The website needs none of the database tools.

## Landing page update

The full suite passed with **93 tests** across Node (45), Vitest (5), Chromium (26) and Python (17). A separate run against PostgreSQL 16.2 repeated all 18 cases three times. All 72 normalized frames matched and the disposable database had no leftover test schemas. The initial release checks below are retained as a baseline.

The [seven additional browser tests](../tests/browser/landing.spec.js) cover the swap, both guided replays, all 18 card results, history, the mobile menu, keyboard focus, the SQL dialog, offline artwork and navigation. Layout checks ran at 11 widths from 320 to 1920 pixels in both themes. Axe checked the home screen and open SQL dialog in both themes. Device sizes were emulated in Chromium.

| Screen              | Desktop                                    | Mobile                                   |
| ------------------- | ------------------------------------------ | ---------------------------------------- |
| Landing page        | [1440 px](screenshots/landing-1440.png)    | [390 px](screenshots/landing-390.png)    |
| Swapped turns       | [1440 px](screenshots/how-1440.png)        | [390 px](screenshots/how-390.png)        |
| Strategy comparison | [1440 px](screenshots/experiment-1440.png) | [390 px](screenshots/experiment-390.png) |

## Initial release baseline

## Environment

| Part                         | Version used                                          |
| ---------------------------- | ----------------------------------------------------- |
| Node.js and npm              | 24.24.0 and 11.21.3                                   |
| React and Vite               | 19.3.1 and 7.3.8                                      |
| ESLint and Prettier          | 9.39.5 and 3.10.3                                     |
| Vitest and Playwright        | 4.1.12 and 1.66.1                                     |
| Chromium and axe integration | Chromium 158.0.8127.0 and @axe-core/playwright 4.14.1 |
| Python and psycopg           | 3.12.16 and 3.3.11                                    |
| Disposable database          | PostgreSQL 16.2 on loopback with SCRAM authentication |

## Executed checks

The source archive was extracted into a separate directory and reinstalled from the lockfile. The release archive also includes this verification report, [selected output](checks.txt) and [production screenshots](screenshots/).

| Command                                                         | Result                                                                                                                                                         |
| --------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm ci --no-audit --no-fund`                                   | Installed 363 packages from the lockfile.                                                                                                                      |
| `npm run lint`                                                  | Passed with zero ESLint warnings.                                                                                                                              |
| `npm run format:check`                                          | Passed.                                                                                                                                                        |
| `npm run check:traces`                                          | All 18 runs, 72 stored frames and 90 cursor states validated.                                                                                                  |
| `npm test`                                                      | 45 Node tests and 5 Vitest component tests passed. Zero failures or skips.                                                                                     |
| `npm run build`                                                 | Created the static site, versioned lesson entry, local fonts, notices and the offline HTML. The clean build reproduced the same standalone file byte for byte. |
| `npm run dev`                                                   | Browser smoke check opened the waiting link and completed the run.                                                                                             |
| `npm run preview`                                               | Playwright started Vite on loopback, opened the root and versioned links, reloaded and tested history.                                                         |
| `python -m http.server 4813 -b 127.0.0.1 -d dist`               | A plain directory server served the versioned link with its query intact. B waited on turn 2 and one receipt appeared by turn 4.                               |
| `npm run test:e2e`                                              | 19 Chromium tests passed. Zero retries. Includes a network-disabled test of the standalone HTML.                                                               |
| `python -m unittest discover -s tests/python -v`                | 17 Python tests passed.                                                                                                                                        |
| `python lab/check_reference.py` and `python lab/replay.py ABBA` | Validated the shared recording and replayed all three strategies.                                                                                              |
| `npm run verify:db -- --out <fresh-path>`                       | 54 successful schedules. All 72 normalized frames matched. Two schema cleanup probes passed.                                                                   |

The 86 automated tests count each test case once. The 54 database executions are reported separately. A test that characterizes a known oversale passes when the evidence matches that failure.

## Supplied evidence

The source was the Taalmel Build Kit, including the nine-page blueprint, original database harness and read-only recording. Its `reference/check_reference.py` validated all 18 cases, 72 frames and 54 distinct nonempty prefixes by strategy. Its `reference/Interleave-Postgres-Lab/replay.py ABBA` showed both buyers with plain reads, A under locking and B with the guard.

The browser and Python commands use the [same original recording](../public/traces/last-ticket-v1.json). The case is `last-ticket-v1`, with three repetitions on PostgreSQL 16.2 at Read Committed.

## Fresh PostgreSQL measurement

The supplied recorder and the integrated harness were run separately against disposable PostgreSQL 16.2 instances. In each run the lab scheduled six orders under each of three strategies and repeated every combination three times. It compared all repetitions before keeping one set of frames. The independent kit checker also passed on fresh output. The fixture and fresh recordings matched byte for byte.

SHA-256 of the canonical file and the new 16.2 recording

```text
e1b53f8044f1ab3ef4812e68dc59662226c808990de42ce4032becbe87d5bafe
```

| Strategy      | Oversold schedules in the six tested | ABBA                                                                                        |
| ------------- | ------------------------------------ | ------------------------------------------------------------------------------------------- |
| Plain read    | 4 · ABAB, ABBA, BAAB, BABA           | B then A committed, with zero remaining.                                                    |
| Row lock      | 0                                    | A committed on turn 4, B resumed and read zero, then B's queued finish skipped the booking. |
| Guarded write | 0                                    | B committed on turn 3. A's turn 4 update returned no row.                                   |

The separate observer verified the blocker through `pg_blocking_pids`. A cleanup test induced a SQL error while the second buyer was blocked. No test schema or incomplete recording remained. A separate query in the clean database counted zero leftover test schemas. The [integration check](../lab/verify_db.py) compares by strategy and order and validates the PostgreSQL major and patch metadata independently. The [experiment guide](EXPERIMENT.md) includes reproducible setup commands.

## Browser and layout evidence

The [journey tests](../tests/browser/lesson.spec.js) exercise prediction, skipping, cancellation, disabled swaps, manual construction, presets, pause and resume, rapid input, editing from the past, seeking, strategy changes, reset, history, missing or corrupt data, retry, clipboard denial, copy, JSON export and a fresh browser opening the waiting link. The export opens through the same pure player API. An additional browser sweep checks stock, receipt identity, visible effect counts and horizontal overflow for every one of the 90 states at 320 pixels.

The [render tests](../tests/browser/render.spec.js) capture the production build after fonts are ready, with reduced motion. They check page and control overflow, touch targets, console errors and both dialogs. Playwright used a locally provisioned Chromium executable through `TAALMEL_CHROMIUM_PATH`. CI installs the matching Playwright browser.

| CSS width       | Screenshots inspected                                                                                                                                                                                      |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 320             | [Opening](screenshots/opening-320.png), [oversale](screenshots/oversold-320.png), [queued release](screenshots/release-320.png)                                                                            |
| 390             | [Normal](screenshots/normal-390.png), [oversale](screenshots/oversold-390.png), [waiting](screenshots/waiting-390.png), [guard](screenshots/guarded-390.png), [opened panels](screenshots/explore-390.png) |
| 768             | [Dark appearance and release](screenshots/release-768.png)                                                                                                                                                 |
| 1440            | [Opening](screenshots/opening-1440.png), [normal](screenshots/normal-1440.png), [oversale](screenshots/oversold-1440.png), [waiting](screenshots/waiting-1440.png), [guard](screenshots/guarded-1440.png)  |
| 200% equivalent | [Reflow and SQL inspector](screenshots/zoom-200.png) at a 720 × 540 CSS viewport with a 2× device scale, representing a 1440 × 1080 display.                                                               |

Axe ran WCAG 2.0 and 2.1 A and AA rules on the opening state, builder, expanded oversale and expanded row-lock repair in both appearances. Eight scans completed with zero reported violations. The keyboard journey checks visible focus, illegal swaps and playing without a pointer. Manual screenshot review found a wrapped transport at 320 pixels and hard-to-read buyer initials. Both were corrected. Testing also caught focus loss on cancelling an order and mismatches between labels and accessible names. Regression checks passed after the fixes.

To regenerate the screenshots after a production build, run `UPDATE_SCREENSHOTS=1 npm run test:e2e -- render` on macOS or Linux. In PowerShell set `$env:UPDATE_SCREENSHOTS = '1'` and run `npm run test:e2e -- render`. Without this variable, captures go to disposable test output.

## What remains unverified

- The initial local checks preceded the [GitHub Actions runs](https://github.com/aayush-as69/Taalmel/actions/workflows/ci.yml). Public hosting and participant sessions were outside this run. The [pilot sheet](PILOT.md) remains blank.
- Device sizes, touch input and zoom reflow were emulated in Chromium. Physical phones, screen readers, other browser engines and a browser's own zoom menu were outside the available run. Automated checks cannot certify full accessibility.
- Windows and macOS instructions were documented but executed only on Linux. The PostgreSQL server ran directly, so the optional Docker instructions were not exercised.
- npm reported an ESLint 9 deprecation and an advisory about the esbuild installation script. Installation, linting and production bundling completed. No dependency security audit is claimed.
