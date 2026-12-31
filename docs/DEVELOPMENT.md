# Run and contribute to Taalmel

[Documentation](README.md) · [Learner guide](LEARN.md) · [Platform reference](PLATFORM.md)

## Start a development server

Use Git and Node.js 24 with npm, matching [CI](../.github/workflows/ci.yml). The first installation needs network access. The browser app runs independently of Python, PostgreSQL and MySQL.

```sh
git clone https://github.com/aayush-as69/Taalmel.git
cd Taalmel
npm ci
npm run dev
```

If you already extracted the source, open a terminal in the folder containing `package.json` and start with `npm ci`. Open the address Vite prints, usually [localhost:5173](http://localhost:5173). You should see **Can you sell the last ticket twice?** Choose **Explore labs** to see four more topics. Press Ctrl+C to stop the server.

## Build an offline copy

From the project root after `npm ci`, run the following command.

```sh
npm run build
```

| Output                  | How to use it                                                                                                                                                   |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `portable/Taalmel.html` | Open directly in a browser. Share this one file for offline practice. It includes fonts and lesson data.                                                        |
| `dist/`                 | Run `npm run preview` and open the printed URL, usually [localhost:4173](http://localhost:4173). For hosting, see [routing requirements](PLATFORM.md#practice). |

Rebuild after changes. The development server shows live changes while the standalone file and preview show the last build. The optional [classroom](PLATFORM.md#classroom) requires a separate service.

## Find the code

| Change                             | Start with                                                                                                                                                     |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Landing page or ticket player      | [React app](../src/app/), [controls](../src/components/) and [ticket lesson](../src/lessons/ticket.js)                                                         |
| Playback and ticket links          | [Recording checks](../src/engine/recording.js), [schedule search](../src/engine/search.js) and [replay format](../src/engine/replay.js)                        |
| Lab menu, challenges or projection | [Lab routes](../src/Labs.jsx), [replays and projection](../src/Replay.jsx) and [rubric](../src/Rubric.jsx)                                                     |
| Delivery simulation                | [Network model](../src/network.js) and [controls](../src/Network.jsx)                                                                                          |
| Hindi wording                      | [Locale selection](../src/locale.js), [interface messages](../src/messages.json), [initial questions](../src/hi.json) and [alternate cases](../src/cases.json) |
| Database evidence                  | [Python recorders](../lab/), [ticket recording](../public/traces/last-ticket-v1.json) and [other recordings](../src/data/)                                     |
| Connected assignments              | [Classroom UI](../src/Classroom.jsx) and [Flask service](../classroom/)                                                                                        |

## Check a change

Stop the preview server first. Playwright starts its own server on port 4173. Run these commands from the project root after installing dependencies.

```sh
npm run lint
npm run format:check
npm test
npm run check:locales
npm run build
npx playwright install chromium
npm run test:e2e
npm run test:offline
npm run test:journeys
```

On Linux, use `npx playwright install --with-deps chromium` if browser libraries are missing. The offline and journey scripts refresh screenshots under `docs/screenshots/`. Inspect the diff before committing.

The build checks recording integrity. If a recording check fails, examine the diff against the approved fixture before changing any digest. For fresh measurements use [the ticket experiment](EXPERIMENT.md#reproduce-the-measurements) or [other lab recordings](PLATFORM.md#recording) with disposable databases.

For classroom changes, follow [the integration setup](PLATFORM.md#classroom). For translation changes, check both languages in context with the [Hindi review guide](HINDI-REVIEW.md). See the [verification report](VERIFICATION.md) for previous results.
