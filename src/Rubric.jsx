import { hindiEnabled } from './locale'
const rules = {
  'last-ticket': [
    [
      'Each receipt needs a successful update. Two stale reads can produce two receipts even with zero left.',
      'हर रसीद के लिए सफल बदलाव ज़रूरी है। पुराने मान से शेष शून्य होने पर भी दो रसीदें बन सकती हैं।',
    ],
    [
      'A row lock delays B’s read until A finishes. A request to read is not a completed read.',
      'पंक्ति लॉक के कारण B का पठन A के पूरा होने तक रुकता है। अनुरोध और परिणाम अलग हैं।',
    ],
  ],
  transfers: [
    [
      'B needs 303 from A. A can still request 404, closing the cycle. After retry, 303 has ₹900 and 404 has ₹800. Each business ID needs one debit and one credit.',
      'B को A से 303 चाहिए। A के 404 माँगने पर चक्र बनता है। फिर प्रयास के बाद 303 में ₹900 और 404 में ₹800 हैं। हर आईडी के लिए एक जमा और एक निकासी चाहिए।',
    ],
    [
      'Only B is waiting. A holds both locks and can finish. Locking the smaller ID first prevents a reverse dependency.',
      'केवल B रुका है। A के पास दोनों लॉक हैं और वह पूरा कर सकता है। पहले छोटी आईडी लेने से उलटी निर्भरता रुकती है।',
    ],
  ],
  inventory: [
    [
      'B sees 9 before rollback in the InnoDB dirty read. Read Committed hides this write. A new matching ID can still appear in a later search.',
      'InnoDB में B को रोलबैक से पहले 9 दिखता है। Read Committed में यह बदलाव छिपा है। बाद की खोज में नई आईडी आ सकती है।',
    ],
    [
      'Two reservations of six exceed ten. After 40001, repeat the read and decline six when only four places remain.',
      'छह के दो आरक्षण दस से अधिक हैं। 40001 के बाद दोबारा पढ़ें और केवल चार जगह होने पर छह की माँग अस्वीकार करें।',
    ],
  ],
  delivery: [
    [
      'A lost reply says nothing about commit. Keep the same request ID and payload so a retry retrieves the stored receipt.',
      'जवाब खोने से कमिट का पता नहीं चलता। वही आईडी और विवरण भेजकर सहेजी हुई रसीद पाएँ।',
    ],
    [
      'One authority prevents conflicting promises at the cost of refusing isolated writes. A worker must save the message ID together with its effect.',
      'एक प्राधिकरण विरोधी वादे रोकता है, लेकिन संपर्क टूटने पर लिखना रुकता है। वर्कर को संदेश आईडी और असर साथ सहेजने चाहिए।',
    ],
  ],
  'sqlite-wal': [
    [
      'A keeps seeing 5 until the snapshot ends. The stale write failed with 517. Restart before deciding.',
      'स्नैपशॉट समाप्त होने तक A को 5 दिखता है। पुराना लेखन 517 से विफल हुआ। निर्णय से पहले फिर शुरू करें।',
    ],
    [
      'WAL permits readers during a write but only one writer. A busy error requires a bounded retry after release.',
      'WAL लिखते समय पढ़ने देता है लेकिन एक ही लेखक हो सकता है। व्यस्त होने पर लॉक छूटने के बाद सीमित प्रयास करें।',
    ],
  ],
}
export function breakdown(a, key) {
  const marks = Array.from(a, (x, i) => Number(x === key[i]))
  return {
    predict: 2 * marks[0],
    diagnose: marks.slice(1, 4).reduce((a, b) => a + b),
    repair: marks.slice(4, 7).reduce((a, b) => a + b),
    transfer: marks[7] + marks[8],
  }
}
export function Rubric({ value, id, alternate }) {
  const hi = hindiEnabled()
  return (
    <details open>
      <summary>{hi ? 'अंक और कारण' : 'Scoring and explanation'}</summary>
      <p>
        {hi ? 'अनुमान' : 'Predict'} {value.predict}/2 · {hi ? 'पहचान' : 'Diagnose'} {value.diagnose}/3 ·{' '}
        {hi ? 'सुधार' : 'Repair'} {value.repair}/3 · {hi ? 'नया उदाहरण' : 'Transfer'} {value.transfer}/2
      </p>
      <p>{rules[id][Number(alternate)][Number(hi)]}</p>
    </details>
  )
}
