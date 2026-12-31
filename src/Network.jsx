import { msg } from './locale.js'
import { useState, useEffect } from 'react'
import { starts, actions, replay, decode } from './network'
export default function Network({ link }) {
  const [input, set] = useState(() => {
    const p = new URLSearchParams(location.search)
    if (p.has('page')) p.delete('page')
    if (!p.size) return { story: starts[0], seed: 17, log: [], cursor: 0 }
    try {
      if (p.size === 1 && p.has('model')) return decode(p.get('model'))
    } catch {
      return null
    }
    return null
  })
  const [error, fail] = useState('')
  const encoded = input && JSON.stringify([1, input.story, input.seed, input.log, input.cursor])
  const base = link('simulation')
  const url = base + (base.includes('?') ? '&' : '?') + 'model=' + encodeURIComponent(encoded)
  useEffect(() => {
    if (input)
      try {
        history.replaceState(null, '', url)
      } catch {
        return
      }
  }, [url, input])
  if (!input) return <a href={base}>{msg('Invalid model. Restart')}</a>
  const { story, seed, log, cursor } = input
  const states = replay(story, seed, log)
  const s = states[cursor]
  const jump = (i) => set({ ...input, cursor: i })
  return (
    <>
      <h1>{msg('Simulated · message laboratory')}</h1>
      <select
        aria-label={msg('Story')}
        value={story}
        onChange={(e) => set({ ...input, story: e.target.value, log: [], cursor: 0 })}
      >
        {starts.map((x) => (
          <option key={x} value={x}>
            {msg(x)}
          </option>
        ))}
      </select>
      <button onClick={() => set({ ...input, seed: (seed % 99) + 1, log: [], cursor: 0 })}>
        {msg('New request')}
      </button>
      <section>
        <small>
          R{seed} {msg('· Tick')} {cursor} / 32
        </small>
        <h2 aria-live="polite">
          {msg(s.event)} · {msg(s.client)}
        </h2>
        <p className="balances">
          {msg('Durable stock')} {s.stock} {msg('· Receipts')} {Object.keys(s.records).join(', ') || '—'}
        </p>
        {s.worker && (
          <p>
            {msg('Worker')} {msg(s.worker)} {msg('· Queue')} {s.queue}
          </p>
        )}
        {s.replica !== undefined && (
          <p>
            {msg('Replica')} {s.replica} · {msg(s.connected ? 'Connected' : 'Disconnected')}
          </p>
        )}
        {actions(s).map((a) => (
          <button
            key={msg(a)}
            onClick={() => set({ ...input, log: [...log.slice(0, cursor), a], cursor: cursor + 1 })}
          >
            {msg(a)}
          </button>
        ))}
        {!actions(s).length && (
          <p>{s.phase === 'done' ? msg('Complete') : msg('Stopped at the tick limit')}</p>
        )}
        <hr />
        <button disabled={!cursor} onClick={() => jump(cursor - 1)}>
          {msg('Previous')}
        </button>
        <button disabled={cursor === log.length} onClick={() => jump(cursor + 1)}>
          {msg('Next')}
        </button>
        <button onClick={() => set({ ...input, log: [], cursor: 0 })}>{msg('Reset')}</button>
        <ol>
          {log.slice(0, cursor).map((a, i) => (
            <li key={i}>{msg(a)}</li>
          ))}
        </ol>
      </section>
      <p>
        {msg(
          'One action per tick. Delay leaves all messages pending. A crash loses worker memory. The queue retains unacknowledged work. Rewinding and choosing an action replaces the future.',
        )}
      </p>
      <button
        onClick={async () => {
          const value = new URL(url, location.href).href
          try {
            await navigator.clipboard.writeText(value)
          } catch {
            prompt(msg('Copy replay'), value)
          }
        }}
      >
        {msg('Copy scenario')}
      </button>
      <a download="simulated-v1.json" href={'data:application/json,' + encodeURIComponent(encoded)}>
        {msg('Download simulated replay')}
      </a>
      <label>
        {msg('Open scenario')}
        <input
          type="file"
          accept=".json"
          onChange={async (e) => {
            const f = e.target.files[0]
            if (!f) return
            try {
              if (f.size > 1500) throw Error()
              set(decode(await f.text()))
              fail('')
            } catch {
              fail('Invalid replay')
            }
          }}
        />
      </label>
      <p role="alert">{msg(error)}</p>
    </>
  )
}
