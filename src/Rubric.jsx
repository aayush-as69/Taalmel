import { hindiEnabled } from './locale'
const rules = {
  'last-ticket': [
    [
      'Each receipt needs a successful update. Two stale reads can produce two receipts even with zero left.',
      'दोनों ने पुरानी गिनती देखकर बुकिंग की। इसलिए 0 टिकट बचे दिखने पर भी दो रसीदें बन गईं। रसीद तभी दें जब उस बुकिंग के लिए टिकट की गिनती सच में घटी हो और बुकिंग कमिट हो गई हो।',
    ],
    [
      'A row lock delays B’s read until A finishes. A request to read is not a completed read.',
      'B ने गिनती पूछी थी, लेकिन A का लॉक छूटने के बाद ही B को गिनती मिली।',
    ],
  ],
  transfers: [
    [
      'B needs 303 from A. A can still request 404, closing the cycle. After retry, 303 has ₹900 and 404 has ₹800. Each business ID needs one debit and one credit.',
      'B को खाते 303 का लॉक चाहिए, जो A के पास है। जब A भी B से 404 का लॉक माँगता है, तो दोनों एक-दूसरे का इंतज़ार करने लगते हैं। दोबारा कोशिश के बाद खाते 303 में ₹900 और 404 में ₹800 हैं। हर ट्रांसफ़र में एक खाते से एक बार पैसा कटता है और दूसरे में एक बार जमा होता है।',
    ],
    [
      'Only B is waiting. A holds both locks and can finish. Locking the smaller ID first prevents a reverse dependency.',
      'सिर्फ़ B इंतज़ार कर रहा है। A के पास दोनों लॉक हैं, इसलिए A अपना काम पूरा कर सकता है। अगर दोनों पहले छोटे नंबर वाला खाता लॉक करें, तो वे एक-दूसरे के इंतज़ार में नहीं फँसेंगे।',
    ],
  ],
  inventory: [
    [
      'B sees 9 before rollback in the InnoDB dirty read. Read Committed hides this write. A new matching ID can still appear in a later search.',
      'A ने 5 की जगह 9 लिखा और फिर बदलाव वापस ले लिया। इससे पहले ही B को 9 दिख गया था। इसे डर्टी रीड कहते हैं। Read Committed में B को यह बदलाव नहीं दिखता। लेकिन दोबारा खोजने पर कोई नई पंक्ति दिख सकती है जिसे किसी और ने इस बीच कमिट किया हो।',
    ],
    [
      'Two reservations of six exceed ten. After 40001, repeat the read and decline six when only four places remain.',
      'दोनों को शुरू में 10 जगहें खाली दिखीं। अपनी पुरानी गिनती (स्नैपशॉट) देखने से दूसरे की बुकिंग का पता नहीं चला। 6 और 6 मिलाकर 12 जगहें चाहिए थीं। अगर 40001 मिले, तो पूरा लेन-देन फिर शुरू करें। फिर से गिनने पर सिर्फ़ 4 जगहें बची हैं, इसलिए 6 जगहों की बुकिंग स्वीकार नहीं कर सकते।',
    ],
  ],
  delivery: [
    [
      'A lost reply says nothing about commit. Keep the same request ID and payload so a retry retrieves the stored receipt.',
      'जवाब न मिलने पर भी ऑर्डर दर्ज हो सकता है। वही आईडी और वही जानकारी फिर भेजें। अगर सर्वर ने पहले ही बुकिंग दर्ज कर ली है, तो वह पुरानी रसीद लौटाएगा और स्टॉक दोबारा नहीं घटेगा।',
    ],
    [
      'One authority prevents conflicting promises at the cost of refusing isolated writes. A worker must save the message ID together with its effect.',
      'अगर सिर्फ़ मुख्य सर्वर ऑर्डर मंज़ूर करता है, तो एक चीज़ दो बार बेचने से बच सकते हैं। उससे संपर्क टूटने पर कुछ ऑर्डर रोकने पड़ेंगे। दूसरे उदाहरण में संदेश की आईडी और स्टॉक का बदलाव साथ सहेजें, ताकि वही संदेश फिर आने पर स्टॉक दोबारा न घटे।',
    ],
  ],
  'sqlite-wal': [
    [
      'A keeps seeing 5 until the snapshot ends. The stale write failed with 517. Restart before deciding.',
      'A को अब भी शुरू की गिनती 5 दिख रही थी, जबकि B ने 3 कमिट कर दिया था। इसलिए SQLite ने A को पुराने स्नैपशॉट से लिखने नहीं दिया (517)। A को अपना लेन-देन फिर शुरू करके नई गिनती देखनी होगी।',
    ],
    [
      'WAL permits readers during a write but only one writer. A busy error requires a bounded retry after release.',
      'WAL में एक समय पर एक ही लेन-देन बदलाव लिख सकता है। इस दौरान दूसरे लोग डेटा पढ़ सकते हैं। अगर लॉक की वजह से लिखना रुक जाए, तो लॉक छूटने पर फिर कोशिश करें। कोशिशों की एक सीमा रखें।',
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
