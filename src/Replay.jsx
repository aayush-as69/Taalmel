import { hindiEnabled } from './locale'
import initial from './questions.json'
import cases from './cases.json'
import { msg } from './locale.js'
import { useState } from 'react'
export function Replay({ id, run, n, keys, data, restore }) {
  const [message, set] = useState('')
  const source = id === 'delivery' ? 'Simulated' : 'Recorded'
  function encode(k, i) {
    return JSON.stringify({ exportVersion: 2, lesson: id, version: 1, source, run: k, step: i })
  }
  async function load(e) {
    const file = e.target.files[0]
    e.target.value = ''
    if (!file) return
    try {
      if (file.size > 2048) throw Error()
      const raw = await file.text()
      const { run: k, step: i } = JSON.parse(raw)
      if (!keys.includes(k) || !Number.isInteger(i) || !data[k][i] || encode(k, i) !== raw) throw Error()
      restore(keys.indexOf(k), i)
      set('Replay loaded')
    } catch {
      set('Invalid replay. Choose an unchanged export from this lesson.')
    }
  }
  return (
    <details>
      <summary>{msg('Replay file')}</summary>
      <a
        href={'data:application/json;charset=utf-8,' + encodeURIComponent(encode(run, n))}
        download={id + '-v1.json'}
      >
        {hindiEnabled()
          ? id === 'delivery'
            ? 'सिमुलेशन का रीप्ले डाउनलोड करें'
            : 'रिकॉर्ड किया गया रीप्ले डाउनलोड करें'
          : `Download ${source} replay`}
      </a>
      <label>
        {msg('Open replay')} <input type="file" accept=".json" onChange={load} />
      </label>
      <p role="status">{msg(message)}</p>
    </details>
  )
}
export function Projection({ catalog }) {
  const [key, choose] = useState('transfers'),
    [count, reveal] = useState(0)
  const [alternate, change] = useState(false),
    [solutions, show] = useState(false)
  const hi = hindiEnabled()
  const q = (alternate ? cases[key][Number(hi)] : catalog[key]).slice(0, 10)
  const answer = (alternate ? cases[key][0] : initial[key])[10]
  return (
    <section className="projection">
      <select
        aria-label={msg('Project lesson')}
        value={key}
        onChange={(e) => {
          choose(e.target.value)
          show(false)
          reveal(0)
        }}
      >
        {Object.keys(catalog).map((x) => (
          <option value={x} key={x}>
            {msg(x)}
          </option>
        ))}
      </select>
      <button
        onClick={() => {
          change(!alternate)
          reveal(0)
          show(false)
        }}
      >
        {alternate ? msg('Initial case') : msg('Transfer case')}
      </button>
      <h2>{q[0]}</h2>
      <ol>
        {q.slice(1, count + 1).map((x) => (
          <li key={x}>{x}</li>
        ))}
      </ol>
      <button disabled={count === 9} onClick={() => reveal(count + 1)}>
        {msg('Reveal next question')}
      </button>
      <button onClick={() => reveal(0)}>{msg('Reset')}</button>
      <button aria-pressed={solutions} onClick={() => show(!solutions)}>
        {hi ? 'शिक्षक के लिए सही जवाब' : 'Instructor answer key'}
      </button>
      <button onClick={() => window.print()}>
        {solutions ? (hi ? 'जवाब प्रिंट करें' : 'Print answers') : msg('Print questions')}
      </button>
      {solutions ? (
        <ol className="answerKey">
          {q.slice(1).map((x, i) => (
            <li key={x}>
              {x} · {msg(answer[i] === '1' ? 'Yes' : 'No')}
            </li>
          ))}
        </ol>
      ) : (
        <ol className="printOnly">
          {q.slice(1).map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ol>
      )}
    </section>
  )
}
