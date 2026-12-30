import messages from './messages.json'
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
  return text
    .replace(/^(.*?) waits for (.*?) on (.*)$/, '$1 को $3 के लिए $2 का इंतज़ार है')
    .replace(/^(.*?) requests (.*) · cycle$/, '$1 ने $2 माँगा · चक्र')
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
