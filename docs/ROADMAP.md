# After The last ticket

Taalmel v1 covers one case, two buyers, three strategies and six request orders. The ideas below are proposed follow-up work. Use the [GCET pilot](PILOT.md) to decide whether to refine the first lesson before adding another.

## 1. One pickup, two volunteers

[AnnSetu's claim tests](https://github.com/aayush-as69/AnnSetu/blob/main/tests/rescue.integration.test.js#L159) inspire a case about competing promises.

- **Failure.** Two volunteers see the same unassigned rescue. Each accepts and receives a success message. The saved record has room for only one volunteer.
- **Repair.** Use a conditional claim that succeeds only for an unassigned rescue. Require the resulting row and wait for commit before announcing success.
- **Evidence.** Show both outbound confirmations beside the stored volunteer. In each repaired run with two eligible volunteers, exactly one confirmation must agree with the final assignee. A rolled-back claim issues no success.
- **Learning test.** Ask why reading only the final row cannot reveal two promises.

## 2. The shared budget

[FlowForge's budget concurrency test](https://github.com/aayush-as69/FlowForge/blob/main/backend/tests/test_concurrency_and_recovery.py#L34) moves the rule from one row to a group of commitments.

- **Failure.** Two orders of 60 both pass separate checks against a budget of 100. Separate commitment rows can sum to 120.
- **Repair.** Every writer takes the same cost-centre lock before recalculating commitments and deciding whether its order fits. Keep the lock through commit.
- **Evidence.** Display committed spend, remaining funds and each order decision. Check the total after every commit. Add a bounded stress case with eight fresh orders of 30,000 against 100,000. Exactly three fit for total commitments of 90,000.
- **Learning test.** Ask which shared resource needs protection when the orders have different IDs.

## 3. Two transfers stuck in a loop

- **Failure.** A locks account 1 and B locks account 2. Each then requests the other row. Capture the wait cycle with measured blocking evidence. The database may choose either victim.
- **Repair.** Acquire account locks in a consistent order. Roll back an aborted attempt fully. Retry the entire transfer within a bounded policy and reuse its business identifier.
- **Evidence.** Show the cycle, abort and subsequent attempts. Check total balance across accounts and exactly one committed posting per completed transfer. Record an explicit failure when retries run out.
- **Learning test.** Ask how a one-way wait differs from a cycle.

## 4. Export a regression test

If developers want to take a counterexample into CI, use a versioned case ID, request order, strategy and invariant to generate an inspectable pytest example. Map identifiers to reviewed local helpers. Never execute SQL or Python supplied in an imported trace. Recreate the starting rows in an isolated test database, replay the requested schedule, then calculate the business rule from fresh committed observations.

For ABAB the exported **business-rule test** should fail with the plain checkout and pass with both fixes. Keep this separate from the lab's **characterization test**, which succeeds when it reproduces the known plain failure. Report database versions, order, first failing turn and cleanup status. The v1 download remains a JSON recording.

## Release boundaries

Each new lesson needs an independent fixture, event vocabulary, invariant, test coverage and stable versioned route. For searches too large to exhaust, show how many unique orders were examined and keep the rest unknown. Keep unfinished cases out of navigation until they are usable. Public SQL submission, community uploads and multiplayer remain outside the first release.

## Development branch update

The transfers idea now has measured PostgreSQL replays. The local branch also adds an inventory comparison, message-failure simulations, SQLite WAL, four challenge sets and optional classroom workflows. See [build status](BUILD-STATUS.md). Pilot banking with five anonymous learners before wider rollout. Keep the other ideas above outside navigation.
