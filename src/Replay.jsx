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
        {msg('Download')} {source} {msg('replay')}
      </a>
      <label>
        {msg('Open replay')} <input type="file" accept=".json" onChange={load} />
      </label>
      <p role="status">{message}</p>
    </details>
  )
}
export function Projection({ catalog }) {
  const [key, choose] = useState('transfers'),
    [count, reveal] = useState(0)
  const q = catalog[key].slice(0, 10)
  return (
    <section className="projection">
      <select
        aria-label={msg('Project lesson')}
        value={key}
        onChange={(e) => {
          choose(e.target.value)
          reveal(0)
        }}
      >
        {Object.keys(catalog).map((x) => (
          <option key={x}>{x}</option>
        ))}
      </select>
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
      <button onClick={() => window.print()}>{msg('Print questions')}</button>
      <ol className="printOnly">
        {q.slice(1).map((x) => (
          <li key={x}>{x}</li>
        ))}
      </ol>
    </section>
  )
}
