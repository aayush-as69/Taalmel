# GCET pilot for The last ticket

This is a plan for five individual sessions with students learning transactions at Galgotias College of Engineering and Technology. The tables are blank until the sessions take place. The targets below are proposed release criteria.

## Set up one session

Use the same build for all five participants. Open a fresh visit to `/` with the initial order AABB and plain checkout. Use the participant's preferred device and input method. Allow assistive technology and reduced motion. Budget about five minutes per session.

Explain that the exercise tests the lesson design. Participation is voluntary and anyone can stop at any time. Record only a participant code, device class, elapsed time, actions and observations. Avoid names, roll numbers, screen recordings and identifying quotes.

## Run the exercise

1. **Find the mistake.** Ask “There is one ticket. Can you get both buyers to receive confirmed bookings?” Start a 90-second timer after the participant understands the task. Let them explore independently. Record the first point of confusion and the time when two receipts appear. Count a result as unaided only if they have used neither the hint nor a facilitator suggestion.
2. **Stop at the time limit.** If they are stuck at 90 seconds, mark the first task incomplete and offer the built-in hint. Allow one additional minute. If necessary, show ABAB so the next two tasks remain accessible. Keep assisted and unaided outcomes separate.
3. **Explain the evidence.** Ask “The stock counter shows zero. What tells you something went wrong?” Give credit for connecting the two committed receipts to one original ticket and explaining why two writes of zero can hide that mistake. Record whether the participant inspected the event log.
4. **Transfer the idea.** Let the participant examine both repairs on ABAB. Before revealing either ABBA result, ask “A checks, B checks, B tries to finish, then A finishes. Who gets the ticket with a row lock? Who gets it with a guarded write? Why?” Record both predictions before replay. Mark any answer seen earlier as exposed rather than an independent prediction.
5. **Debrief.** Replay both ABBA outcomes. Ask “Which action made the difference easiest to understand?” and “What would you change?” Stop at five minutes, sooner if requested. Mark skipped items explicitly after a session.

## Scoring guide for the facilitator

A row lock gives A the first read and makes B wait. B's finish stays queued until A commits. B then reads zero. With the guard, both see one, B writes first and A's later update returns no row. Score the transfer item only if both winners and their reasons are correct.

| Participant | Device and input | Seconds to two receipts | Hint or help used | Explained zero | Lock prediction | Guard prediction | Explained both | First friction or stop |
| ----------- | ---------------- | ----------------------- | ----------------- | -------------- | --------------- | ---------------- | -------------- | ---------------------- |
| P01         |                  |                         |                   |                |                 |                  |                |                        |
| P02         |                  |                         |                   |                |                 |                  |                |                        |
| P03         |                  |                         |                   |                |                 |                  |                |                        |
| P04         |                  |                         |                   |                |                 |                  |                |                        |
| P05         |                  |                         |                   |                |                 |                  |                |                        |

| Measure                                          | Proposed target | Actual result |
| ------------------------------------------------ | --------------- | ------------- |
| Two confirmed bookings unaided within 90 seconds | 4 of 5          |               |
| Explains how zero stock hides the oversale       | 4 of 5          |               |
| Predicts and explains both ABBA winners          | 3 of 5          |               |

## Decide what to change

If students miss the swap, make the editable order easier to recognize. If they overlook the second receipt, bring the original capacity and receipt count closer together. If they confuse waiting with rejection, revisit the queued action and resumption in the event log. Repeat the affected exercise after a revision. Five sessions give design feedback, with no claim about the wider student population.
