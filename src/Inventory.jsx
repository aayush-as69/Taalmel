import { hindiEnabled, msg } from './locale'
import { useState } from 'react'
const levels = ['Read Uncommitted', 'Read Committed', 'Repeatable Read', 'Serializable']
const levelDescriptions = {
  'Read Uncommitted': 'कुछ डेटाबेस में दूसरे के बिना कमिट किए बदलाव भी दिख सकते हैं।',
  'Read Committed': 'दूसरे के बदलाव कमिट होने के बाद ही दिखते हैं।',
  'Repeatable Read': 'उसी लेन-देन में एक ही पंक्ति फिर से पढ़ें, तो दूसरे के बदलाव से उसकी गिनती नहीं बदलती।',
  Serializable: 'नतीजा ऐसा होता है जैसे लेन-देन एक-एक करके हुए हों।',
}
const explanations = {
  Dirty: [
    'Can B read 9 before A rolls back?',
    'A अपना बदलाव वापस लेता है (रोलबैक)। क्या उससे पहले B को 9 दिख सकता है?',
    'B reads before rollback only if the request can finish. A waiting read resumes after the rollback.',
  ],
  Reread: [
    'Will A see a different quantity on the second read?',
    'जब A दोबारा जाँच करेगा, तो क्या उसे बदली हुई गिनती दिखेगी?',
    'The new transaction sees the committed sale. A stable snapshot keeps the earlier 5.',
  ],
  Phantom: [
    'Will P4 join the matching set on the second search?',
    'A फिर से उन चीज़ों को खोजता है जिनकी गिनती 5 से कम है। क्या इस बार सूची में P4 भी दिखेगा?',
    'Compare the sorted IDs below 5. P1 equals 5 and is excluded.',
  ],
  Capacity: [
    'Will the two reservations exceed ten spaces?',
    'दोनों बुकिंग मिलाकर क्या 10 से ज़्यादा जगहें बुक हो जाएँगी?',
    'Different rows can still break one shared rule. After 40001 the entire decision must run again.',
  ],
}
export default function Inventory({ name, keys, branch, frames, n, t }) {
  const [story] = name.split(' · ')
  const [guess, set] = useState(null)
  const [en, hi, why] = explanations[story]
  const decisive = frames.findIndex(
    (f) =>
      f &&
      (story === 'Dirty'
        ? f.title.startsWith('B reads')
        : story === 'Capacity'
          ? /40001|B reserves/.test(f.title)
          : false),
  )
  const turn =
    decisive >= 0 ? decisive : frames.map((f) => f?.title.startsWith('A reads')).lastIndexOf(true)
  const result = frames[turn]?.title || ''
  const yes =
    story === 'Dirty'
      ? result.includes('[9]')
      : story === 'Reread'
        ? result.includes('[3]')
        : story === 'Phantom'
          ? result.includes('4]')
          : result.includes('reserves')
  return (
    <>
      <details>
        <summary>{t('Isolation levels and guarantees', 'किस सेटिंग में क्या दिखता है?')}</summary>
        <p>
          {t(
            'The standard excludes dirty reads from Read Committed, changing row values from Repeatable Read, and phantom reads at Serializable. Engines can provide stronger guarantees.',
            'ये नियम बताते हैं कि एक लेन-देन को दूसरे के कौन-से बदलाव दिख सकते हैं। कुछ डेटाबेस इनसे ज़्यादा सुरक्षा भी देते हैं।',
          )}
        </p>
        {levels.map((level) => (
          <div key={level}>
            <strong>{msg(level)}</strong>
            {hindiEnabled() && <p>{levelDescriptions[level]}</p>}
            {['PostgreSQL', 'MySQL'].map((engine) => {
              const i = keys.findIndex((k) => k.startsWith(story + ' · ' + level + ' · ' + engine))
              return (
                <button
                  key={engine}
                  disabled={i < 0}
                  aria-pressed={keys[i] === name}
                  onClick={() => branch(i)}
                >
                  {engine}
                  {i < 0 ? t(' · unrecorded', ' · दर्ज नहीं') : ''}
                </button>
              )
            })}
          </div>
        ))}
      </details>
      {n < turn ? (
        <div>
          {t(en, hi)}{' '}
          <button aria-pressed={guess === true} onClick={() => set(true)}>
            {t('Yes', 'हाँ')}
          </button>
          <button aria-pressed={guess === false} onClick={() => set(false)}>
            {t('No', 'नहीं')}
          </button>
        </div>
      ) : (
        <p role="status">
          {guess !== null &&
            (guess === yes
              ? t('Correct. ', 'सही। ')
              : t('Check the recorded value. ', 'रिकॉर्ड में दिखी गिनती फिर देखें। '))}
          {msg(why)}
        </p>
      )}
    </>
  )
}
