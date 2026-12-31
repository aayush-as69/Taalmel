# Your first two experiments

[Documentation](README.md) · [Teaching guide](TEACH.md)

Open **Taalmel.html** in a browser if someone shared it with you. If you downloaded the GitHub source, [build the file first](DEVELOPMENT.md#build-an-offline-copy). No account, database or SQL knowledge is needed.

Start in English or choose **हिन्दी**. Use **English** to switch back. The language setting stays in this browser when storage is available.

## 1. One ticket, two buyers

Imagine a theatre with one seat left. A and B each check the seat count, then try to book. Each letter in the request order stands for one turn. The first time you see a letter, that buyer checks. The second time, they finish.

| Turn | AABB                  | ABAB                 |
| ---- | --------------------- | -------------------- |
| 1    | A sees one seat       | A sees one seat      |
| 2    | A books it            | B also sees one seat |
| 3    | B sees zero seats     | A books it           |
| 4    | B leaves empty-handed | B books it too       |

On the home page, find **How it works** and press **Try the swap**. Only two turns moved. Both buyers now use the same old count. This is a **race condition** because changing the timing changes the result.

![Two confirmed bookings and zero tickets left after the ABAB race](screenshots/ticket-result-en.png)

### Can you fix it?

1. Choose **Explore labs** and scroll below the four cards to **The last ticket**.
2. Set **Request order** to `ABAB`. Keep **Plain read**. Use **Next** to step through the timeline or the double arrow (**Run to end**) to finish.
3. Check both the stock count and the receipts. Zero tickets plus two bookings breaks the rule that the total must equal one.
4. Select **Row lock** and inspect turn 2. A has reserved access to the stock row. B must wait. After A finishes, B reads zero.
5. Try **Guarded write**. Both buyers can read one, but the database checks that a seat remains at the moment of purchase. Only one booking succeeds.

**Try a prediction.** Change the order to `ABBA`. A checks first, but B tries to pay first. Which fix lets B win? [Check the explanation](EXPERIMENT.md#why-abba-changes-the-winner).

## 2. A reply goes missing

Choose **Explore labs → delivery → Explore → Inject faults step by step**. Keep the reply scenario. This is a simulation, so every choice is repeatable.

1. Choose **Send**, **Commit**, then **Lose reply**. A commit means the service saved the order. The customer still has no confirmation.
2. Choose **Retry new ID**. The service sees a second order. Both units are gone.
3. Choose **Previous**, then **Retry original**. With the original request ID, the service can return the first receipt. Only one unit was sold.

A missing reply tells you what the customer heard. It cannot tell you whether the service saved the order.

## What to try next

| In **Explore labs** | Look for                                             | The idea                                                                                                                         |
| ------------------- | ---------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| transfers           | The arrows at steps 3 and 4                          | A wait becomes a **deadlock** when each side needs the other to move first.                                                      |
| inventory           | Two reads of the same stock count                    | **Isolation** controls which changes another transaction can see. A transaction groups operations that succeed or fail together. |
| sqlite-wal          | A read before and after starting a fresh transaction | A **snapshot** is the version of the data a reader can see. An older snapshot can stay unchanged after a new write.              |

## Check your understanding

Choose **Challenge** on a card or **Ticket challenge** below the cards. Each topic has two cases. Each case has nine decisions worth ten points. The first prediction is worth two points and the other eight decisions are worth one each. **Skip** earns zero. **Mastered** means at least 8/10 with both final questions correct. Those questions ask you to apply the idea to another situation.

Use **Hint** when stuck. Review the feedback and try the other case. Practice scores and unfinished answers stay in local browser storage when available. They do not sync across devices or go to a teacher.

## Common questions

- **Why does the file show code or a blank page?** Save the complete `Taalmel.html` file and open it in a browser outside the attachment preview. The source file `index.html` needs a development server.
- **Where is the ticket lab?** It opens from the home page. The [lab menu](screenshots/labs-en-mobile.png) also links to it below the four other topics.
- **How do I start fresh?** Choose **Clear practice** under **Explore labs** and confirm. This clears local practice records, drafts and resume information for this browser. Clearing site data or ending a private session can also remove progress.
- **Why can't I submit an assignment?** An offline copy supports personal practice. Use the connected link from your teacher and sign in for assignments.
