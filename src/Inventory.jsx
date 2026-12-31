import { msg } from './locale'
import { useState } from 'react'
const levels = ['Read Uncommitted', 'Read Committed', 'Repeatable Read', 'Serializable']
const explanations = {
  Dirty: [
    'Can B read 9 before A rolls back?',
    'क्या A के रोलबैक से पहले B को 9 दिख सकता है?',
    'B reads before rollback only if the request can finish. A waiting read resumes after the rollback.',
  ],
  Reread: [
    'Will A see a different quantity on the second read?',
    'क्या दूसरी बार A को बदली हुई मात्रा दिखेगी?',
    'The new transaction sees the committed sale. A stable snapshot keeps the earlier 5.',
  ],
  Phantom: [
    'Will P4 join the matching set on the second search?',
    'क्या दूसरी खोज में P4 भी मिलेगा?',
    'Compare the sorted IDs below 5. P1 equals 5 and is excluded.',
  ],
  Capacity: [
    'Will the two reservations exceed ten spaces?',
    'क्या दोनों आरक्षण दस जगहों से अधिक होंगे?',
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
        <summary>{t('Isolation levels and guarantees', 'पृथक्करण स्तर और गारंटी')}</summary>
        <p>
          {t(
            'The standard excludes dirty reads from Read Committed, changing row values from Repeatable Read, and phantom reads at Serializable. Engines can provide stronger guarantees.',
            'Read Committed से अधूरे बदलाव, Repeatable Read से बदलते मान और Serializable पर नई मिलती पंक्तियाँ रोकी जाती हैं। इंजन इससे अधिक सुरक्षा दे सकता है।',
          )}
        </p>
        {levels.map((level) => (
          <div key={level}>
            <strong>{msg(level)}</strong>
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
              : t('Check the recorded value. ', 'रिकॉर्ड का मान देखें। '))}
          {msg(why)}
        </p>
      )}
    </>
  )
}
