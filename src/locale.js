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
    .replace(/^Swap steps (\d+) and (\d+)$/, 'चरण $1 और $2 की जगह आपस में बदलें')
    .replace(/^Buyer (.) must check before finishing[.]$/, 'पहले देखें कि खरीदार $1 के लिए कितने टिकट बचे हैं।')
    .replace(/^Logical tick (\d+)$/, 'चरण $1')
    .replace(/^Reserved /, 'आरक्षित ')
    .replace(/^Replica shows /, 'रेप्लिका पर ')
    .replace(/^(.*?) waits for (.*?) on (.*)$/, '$1 को खाता $3 लॉक करने के लिए $2 का इंतज़ार है।')
    .replace(
      /^(.*?) requests (.*) · cycle$/,
      '$1 ने खाता $2 लॉक करने को कहा। अब दोनों एक-दूसरे का इंतज़ार कर रहे हैं।',
    )
    .replace(/^([AB]) waits for ([AB])$/, '$1 को $2 का इंतज़ार है।')
    .replace(/^([AB]\.\d+) holds (\d+)$/, '$1 ने खाता $2 लॉक किया।')
    .replace(/^([AB]) reserves (\d+)$/, '$1 ने $2 जगहें बुक कीं।')
    .replace(/^New transaction reads (.+)$/, 'नए लेन-देन में दिखा $1')
    .replace(/^([AB]) writes (\d+) · pending$/, '$1 ने $2 लिखा। अभी कमिट नहीं हुआ है।')
    .replace(/^([AB]) reads (.+)$/, '$1 को दिखा $2')
    .replace(/^([AB]) releases$/, '$1 ने लॉक छोड़ दिया।')
    .replace('B commits', 'B ने बदलाव पक्का किया (कमिट)।')
    .replace('A + B · BEGIN', 'A और B · शुरुआत')
    .replace('Recorded · ', 'रिकॉर्ड किया गया · ')
    .replace('Simulated · ', 'सिमुलेशन · ')
    .replace('Store → committed ', 'सर्वर ने बुकिंग कमिट की · ')
    .replace('Client → service', 'ग्राहक → सेवा')
    .replace('Client receives receipt', 'ग्राहक को रसीद मिली')
    .replace('Queue → worker', 'कतार → वर्कर')
    .replace('Replica reads', 'रेप्लिका पर स्टॉक')
    .replace('Stock ', 'स्टॉक ')
    .replace(' promises', ' वादे')
    .replace(' promise', ' वादा')
    .replace(' intents', ' इरादे')
    .replace(' intent', ' इरादा')
    .replace(' replica ', ' रेप्लिका ')
    .replace(' committed', ' कमिट हुआ')
    .replace(' aborted · locks released', ' रद्द · लॉक छूटे')
    .replace(' rolls back', ' ने बदलाव वापस लिया (रोलबैक)।')
}
export function formatDate(date) {
  return new Intl.DateTimeFormat(hi ? 'hi-IN' : 'en-IN', {
    dateStyle: 'medium',
    timeStyle: 'long',
    timeZone: 'UTC',
  }).format(new Date(date))
}
