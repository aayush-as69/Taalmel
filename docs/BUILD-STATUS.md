# Taalmel 2.0 · FULL local development

Branch `feature/taalmel-2-full` starts at 27791ad. The ticket recording is unchanged. Public practice has no database or service dependency. See [verification](VERIFICATION.md), [operating instructions](PLATFORM.md) and [screenshots](screenshots/).

## Implemented and tested locally

1. Banking has nine PostgreSQL runs, observed wait edges, 40P01 recovery, ordered prevention and strict business ID and posting checks. The recorder retries the entire transaction. Exhaustion uses a controlled test double.
2. Inventory has 27 PostgreSQL and MySQL recordings. Learners predict the observation, compare isolation levels and jump to differences. Checkpoint alignment inserts gaps where one recording lacks an event.
3. Delivery has eleven guided branches and an interactive simulator. Replay files and links preserve ordered actions, a seed, a version and a cursor. Invalid transitions and excessive logs are rejected.
4. SQLite has three WAL recordings. Five topics each have two English and Hindi assessments. Offline practice includes local history, projection, separate printable questions and answers, and language switching.
5. The optional Flask classroom supports invitation rotation, scoped assignments, initial and follow-up forms, hint and language settings, answer-by-answer resume, transactional receipts, delayed results, rubric breakdowns, matched scores, feedback, reporting, archive and confirmed deletion.

## Limits and release decision

- Keep this a formative local build. The ticket experience retains its existing dedicated controls and URL parser. The newer labs share another player. A source build verifies all approved recording bytes. At runtime, optional packs are shape-checked separately. A damaged JavaScript bundle still requires a clean copy.
- The public catalogue has two pinned assessment forms per topic. Subcases share each topic's rubric. Free-form network experiments remain ungraded. Public answer keys can be inspected. Resetting device storage clears local history, including hint and exposure flags. Prior exposure outside the application cannot be inferred.
- The Hindi catalogue covers the main flows, including ticket controls, assessment prompts and explanations. The automated check covers paired prompts, interpolation markers, recorded titles and states, and simulation actions. SQL, product names, identifiers, standard isolation names and error codes remain intact. The implementation uses English source keys and inline pairs in several components. Browser-native controls may follow the device locale. Full linguistic equivalence, spoken labels and language-specific layout still need [independent review](HINDI-REVIEW.md).
- Classroom review uses public, concept-specific checkpoints. Some questions map to the same checkpoint. Matched follow-ups compare the earliest scores for each learner across two different forms. The home response loads the accessible class overview together. The class report is paginated. PostgreSQL shares login, registration and join limits across processes. Groups behind one network address may share a limit.
- This branch has no external rollout. The local service now uses shared throttling, host restrictions, security headers, database timeouts and a tested Waitress entry point. All four [hosted checks](VERIFICATION.md#hosted-verification) passed. Live proxy and load verification, operations review, bilingual review and the five-person GCET pilot remain pending. Use only synthetic records. Keep [the observation sheet](BANK-PILOT.md) blank until a separately authorized pilot.
