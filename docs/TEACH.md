# Teach with Taalmel

[Documentation](README.md) · [Learner guide](LEARN.md)

## Run a discussion without accounts

Open a copy of `Taalmel.html` on the projector or [start a local copy](DEVELOPMENT.md). One device is enough. Ask learners to vote before each reveal.

1. **Predict.** Choose **Explore labs → transfers → Explore**. Advance to step 3. Ask which transfer can still make a request. A is waiting for B. B can still act.
2. **Observe.** Advance to step 4. B now needs something A holds. Each waits for the other. This is a **deadlock**. Ask whether adding more money would help.
3. **Explain.** Finish the recording. Find which attempt PostgreSQL cancelled and which transfer retried. Check the final balances of ₹900 and ₹800. Together they still add up to ₹1,700.
4. **Change one thing.** Choose the ordered run. Both transfers now request the accounts in the same order. Ask why a wait is still possible but the cycle disappears.

[First wait](screenshots/full-wait.png) · [Deadlock](screenshots/full-cycle.png) · [Final balances](screenshots/full-ledger.png)

## Check understanding

Choose **Explore labs → Teach**. Select a topic and press **Reveal next question** for each vote. **Reset** hides the questions again. **Transfer case** gives a different situation that tests the same idea.

Use **Print questions** to make a handout. Stop projecting before opening **Instructor answer key**, then choose **Print answers** for your own copy. The **हिन्दी** button switches the presentation language.

Learners can practise independently on their own copies. Their scores stay in their browsers. The answers ship with the app, so use these activities for discussion and practice.

## When you need submitted work

The optional [classroom service](PLATFORM.md#classroom) requires accounts and a server. Use synthetic records only while [deployment checks](PLATFORM.md#connected-service-hardening) are pending.

Create a class, invite learners and have them join **before** assigning work. Each assignment saves its membership, questions and grading rules when published. Choose the language, hints and release policy. If you choose manual release, learners must wait for you to release results.

For a follow-up, assign the other case to the same group. The comparison includes learners who completed both cases and uses their first scores. See the [banking pilot plan](BANK-PILOT.md) for a structured observation exercise.
