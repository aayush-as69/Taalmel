import messages from './messages.json' with { type: 'json' }
let hi = false
try {
  hi = localStorage.getItem('tm2:hi') === 'true'
} catch {
  /* ephemeral */
}
export function hindiEnabled() {
  return hi
}
export function changeLanguage() {
  hi = !hi
  try {
    localStorage.setItem('tm2:hi', JSON.stringify(hi))
  } catch {
    /* ephemeral */
  }
  document.documentElement.lang = hi ? 'hi' : 'en'
  window.dispatchEvent(new Event('taalmel-language'))
}
export function msg(text) {
  if (!hi || typeof text !== 'string') return text
  if (Object.hasOwn(messages, text)) return messages[text]
  // Composite scenario labels contain translated terms alongside stable engine and revision IDs.
  const label = text
    .split(' · ')
    .map((x) => (Object.hasOwn(messages, x) ? messages[x] : x))
    .join(' · ')
  return label
    .replace(
      /^Inspect turns (\d+) and (\d+)\. What if the other buyer went first\?$/,
      'चरण $1 और $2 देखें। अगर दूसरा खरीदार पहले आता तो क्या होता?',
    )
    .replace(/^Swap steps (\d+) and (\d+)$/, 'चरण $1 और $2 बदलें')
    .replace(/^Buyer (.) must check before finishing[.]$/, 'खरीदार $1 पहले उपलब्धता देखे।')
    .replace(/^Logical tick (\d+)$/, 'तार्किक चरण $1')
    .replace(/^Reserved /, 'आरक्षित ')
    .replace(/^Replica shows /, 'प्रतिलिपि में ')
    .replace(/^(.*?) waits for (.*?) on (.*)$/, '$1 को $3 के लिए $2 का इंतज़ार है')
    .replace(/^(.*?) requests (.*) · cycle$/, '$1 ने $2 माँगा · चक्र')
    .replace(' waits for ', ' प्रतीक्षा करता है · ')
    .replace('B commits', 'B कमिट करता है')
    .replace('A + B · BEGIN', 'A और B · शुरुआत')
    .replace('Recorded · ', 'रिकॉर्ड किया गया · ')
    .replace('Simulated · ', 'सिमुलेशन · ')
    .replace('Store → committed ', 'भंडार → कमिट ')
    .replace('Client → service', 'ग्राहक → सेवा')
    .replace('Client receives receipt', 'ग्राहक को रसीद मिली')
    .replace('Queue → worker', 'कतार → वर्कर')
    .replace('Replica reads', 'प्रतिलिपि में मान')
    .replace('Stock ', 'भंडार ')
    .replace(' promises', ' वादे')
    .replace(' promise', ' वादा')
    .replace(' intents', ' इरादे')
    .replace(' intent', ' इरादा')
    .replace(' replica ', ' प्रतिलिपि ')
    .replace(' holds ', ' के पास ')
    .replace(' reads ', ' ने पढ़ा ')
    .replace(' committed', ' कमिट हुआ')
    .replace(' aborted · locks released', ' रद्द · लॉक छूटे')
    .replace('New transaction', 'नया लेन-देन')
    .replace(' writes ', ' ने लिखा ')
    .replace(' · pending', ' · लंबित')
    .replace(' rolls back', ' ने बदलाव वापस लिए')
    .replace(' reserves ', ' ने आरक्षित किया ')
    .replace(' commits', ' कमिट करता है')
    .replace(' releases', ' छोड़ता है')
}
export function formatDate(date) {
  return new Intl.DateTimeFormat(hi ? 'hi-IN' : 'en-IN', {
    dateStyle: 'medium',
    timeStyle: 'long',
    timeZone: 'UTC',
  }).format(new Date(date))
}
