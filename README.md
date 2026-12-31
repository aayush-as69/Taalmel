# Taalmel · तालमेल

[![Verify Taalmel](https://github.com/aayush-as69/Taalmel/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/aayush-as69/Taalmel/actions/workflows/ci.yml)

**How can two people get a receipt for the last ticket?** Both buyers check while one seat is available. Each checkout records a booking and writes zero back to the database. The stock count looks right. The two receipts tell a different story.

Taalmel is a browser playground for learning what happens when requests overlap. In five interactive labs, you predict what happens next, step through the evidence and try a fix. You can start without knowing SQL.

[First lesson](docs/LEARN.md) · [Run from source](#run-from-source) · [Teach a class](docs/TEACH.md) · [All documentation](docs/README.md)

## Start here

- **Have a copy of `Taalmel.html`?** Open it in a browser. It works offline. All five labs, practice questions and the teaching view work without signing in.
- **Have the source code?** [Build the app](#run-from-source) to create that file or run it locally. The GitHub source ZIP does not include the generated app.
- **Just browsing?** Follow the [illustrated walkthrough](docs/LEARN.md) or open the [lab menu on mobile](docs/screenshots/labs-en-mobile.png).

The app starts in **English**. Choose **हिन्दी** to switch languages. Your browser remembers your choice when local storage is available.

## Try the last ticket

1. On the home page, find **How it works**. In `AABB`, buyer A checks and finishes before B checks. Only A gets a receipt.
2. Choose **Try the swap**. In `ABAB`, both buyers check before either finishes. How many receipts should there be?
3. Open **Explore labs → The last ticket**. Set **Request order** to `ABAB`, choose **Plain read** and press the double arrow (**Run to end**). Count the bookings.
4. Repeat with **Row lock**. Watch B wait at turn 2. When A finishes, B sees the updated stock.

![The ABAB checkout shows two confirmed bookings for one ticket. The timeline shows both buyers reading one before either finishes.](docs/screenshots/ticket-result-en.png)

**The rule to check** is simple. Tickets left plus confirmed bookings should always equal one. [Compare all six orders and three strategies](docs/EXPERIMENT.md#results-by-request-order).

## Choose a lab

| Question                                                          | Lab             | Evidence                                          |
| ----------------------------------------------------------------- | --------------- | ------------------------------------------------- |
| Can the last ticket sell twice?                                   | The last ticket | PostgreSQL bookings and stock                     |
| Why are two transfers stuck when both accounts have enough money? | Transfers       | PostgreSQL locks, retries and balances            |
| Can two people see different stock counts?                        | Inventory       | Side-by-side PostgreSQL and MySQL reads           |
| Did my order go through if the reply never arrived?               | Delivery        | A simulation where you can lose a reply and retry |
| Why does an old read still show the previous value?               | SQLite WAL      | SQLite snapshots before and after a write         |

Four labs replay saved database experiments. Delivery uses a step-by-step model. Your browser can replay every example without connecting to a database.

Choose **Challenge** to practise a topic or **Ticket challenge** for the first lab. Practice stays in this browser. Only the optional connected **Classroom** needs an account and a server. Use synthetic data while classroom evaluation is pending.

## Run from source

Install Git and [Node.js 24](https://nodejs.org/) with npm. Run these commands in a terminal.

```sh
git clone https://github.com/aayush-as69/Taalmel.git
cd Taalmel
npm ci
npm run dev
```

Open the address printed by Vite, usually [localhost:5173](http://localhost:5173). Choose **Explore labs**. Stop the server with Ctrl+C.

For an offline copy, run `npm run build` in the same folder. Open **`portable/Taalmel.html`** directly or share that single file. The separate `dist/` directory is for a web server.

## Go further

- [Learner guide](docs/LEARN.md) · Walk through a second example, understand scoring and troubleshoot common issues.
- [Teaching guide](docs/TEACH.md) · Run a group exercise, print questions or explore connected assignments.
- [Developer guide](docs/DEVELOPMENT.md) · Find the code, test changes and reproduce recordings.
- [Project status](docs/BUILD-STATUS.md) · Check known limits, review progress and rollout readiness.
