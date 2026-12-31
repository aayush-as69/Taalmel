# Hindi review · हिन्दी भाषा समीक्षा

**Status** — The AI language review covered the interface, practice questions and feedback. Human review began against `54b2140`. The reviewer approved revised banking items 5 (`transfers/k4/2`) and 6 (`transfers/m7/3`). Full sign-off remains pending.

Run `python scripts/review.py > Hindi-review.csv` in a UTF-8 terminal. The sheet pairs the ten assessment forms and interface catalogue without including answer keys. Keep one copy with the Git revision being reviewed. Mark each row **Accept** or **Revise**. Write the proposed wording and the reason for every revision. Leave unchecked rows blank.

हर प्रश्न का उत्तर दोनों भाषाओं में अलग-अलग तय करें। यदि उत्तर बदलता है, तो कारण और सुझाया हुआ सुधार लिखें। विशेषकर ‘हो सकता है’ और ‘ज़रूरी है’ के बीच का अंतर जाँचें। यह भी जाँचें कि कौन किसका इंतज़ार कर रहा है और कब कोई बदलाव स्थायी हुआ।

## In context

1. Open `/lab/transfers/v1?run=0&step=3`. Change language before closing the cycle. Explain the direction of both edges and inspect balances, retry and posting text.
2. Compare `/lab/inventory/v1?run=0&step=2&compare=17`. Check that a missing step and a blocked read have different meanings. Keep SQL keywords, engine names and error codes intact.
3. At `/simulation`, lose a reply. Check that uncertainty about delivery does not imply rollback. Try the alternate request ID.
4. Check the SQLite snapshot, ticket replay inspector, search hints and classroom validation. Check feedback for both forms in every topic, including the printed instructor key. Review spoken control names, wrapping at 320 px and desktop projection.
5. Record the revision, date, reviewed screens, unresolved references and decision. Confirm corrections on the revised build. No learner details belong in these notes.

| Revision | Date | Screens checked | Unresolved references | Decision |
| -------- | ---- | --------------- | --------------------- | -------- |
|          |      |                 |                       |          |
