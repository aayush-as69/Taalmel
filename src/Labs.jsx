import { Evidence, Decisions } from './Evidence'
import { Projection, Replay } from './Replay'
import translated from './hi.json'
import { useState, useEffect } from 'react'
import transfers from './data/transfers.json'
import inventory from './data/inventory.json'
import wal from './data/sqlite-wal.json'
import questions from './questions.json'
import { delivery, grade } from './model'
import Classroom from './Classroom'
import './labs.css'
const labs = { transfers, inventory, delivery, 'sqlite-wal': wal }
const titles = [
  'Both transfers have enough money. Why can’t either one finish?',
  'What can a transaction see?',
  'Did the order go through?',
  'When does a snapshot change?',
]
const hindi = [
  'दोनों खातों में पैसे हैं। लेन-देन क्यों रुके हैं?',
  'लेन-देन में क्या दिखाई देता है?',
  'क्या ऑर्डर पूरा हुआ?',
  'स्नैपशॉट कब बदलता है?',
]
const file = location.protocol === 'file:',
  params = new URLSearchParams(location.search)
const path = file ? params.get('page') || '' : location.pathname.slice(1).replace(/\/$/, '')
function link(route) {
  return file ? '?page=' + route : '/' + route
}
const [mode, id, v, extra] = path.split('/')
export const active =
  ['labs', 'teach', 'classroom', 'challenge', 'assignment'].includes(mode) ||
  (mode === 'lab' && id !== 'last-ticket')
function save(k, val) {
  try {
    localStorage.setItem('tm2:' + k, JSON.stringify(val))
  } catch {
    return false
  }
  return true
}
function get(k) {
  try {
    return JSON.parse(localStorage.getItem('tm2:' + k))
  } catch {
    return null
  }
}
function Challenge({ t }) {
  const q = [...t(questions[id].slice(0, 10), translated[id]), questions[id][10]],
    [a, set] = useState(() => {
      const draft = get('draft' + id)
      return typeof draft === 'string' && /^[01-]{1,8}$/.test(draft) ? draft : ''
    }),
    [hint, h] = useState(() => Number(get('hint' + id)) || 0),
    [history, keep] = useState(() => get(id) || [])
  const result = grade(q[10], a)
  function answer(x) {
    const next = a + x
    if (!save('draft' + id, next)) alert('Storage unavailable · practice only')
    if (next.length === 9) {
      const list = [
        ...history,
        {
          a: next,
          hint,
          status:
            hint === 3
              ? 'exposed'
              : history.length
                ? 'repeated'
                : next.includes('-')
                  ? 'skipped'
                  : hint
                    ? 'assisted'
                    : 'independent',
          ...grade(q[10], next),
        },
      ]
      save(id, list)
      keep(list)
    }
    set(next)
  }
  return (
    <section>
      <strong>
        Challenge · {id} · {a.length}/9
      </strong>
      <h2>{q[0]}</h2>
      {a.length < 9 ? (
        <>
          <p>{q[a.length + 1]}</p>
          <button onClick={() => answer('1')}>{t('Yes', 'हाँ')}</button>
          <button onClick={() => answer('0')}>{t('No', 'नहीं')}</button>
          <button onClick={() => answer('-')}>Skip</button>
          <button
            disabled={hint >= 3}
            onClick={() => {
              save('hint' + id, hint + 1)
              h(hint + 1)
            }}
          >
            Hint
          </button>
          {hint > 0 && (
            <p>
              {
                [
                  'Separate the request from the committed change.',
                  {
                    transfers: 'Draw an arrow from each waiter to the current holder.',
                    inventory: 'Check B’s read before A rolls back.',
                    delivery: 'Check the original request ID in the store.',
                    'sqlite-wal': 'Find the point where A ends the transaction.',
                  }[id],
                  {
                    transfers:
                      'One arrow still lets the holder proceed. A closed loop prevents progress.',
                    inventory:
                      'At Read Uncommitted InnoDB can return a value that is later rolled back.',
                    delivery: 'Store the ID, effect and receipt together. Reuse the ID for a retry.',
                    'sqlite-wal':
                      'A new transaction can see the commit. An old snapshot cannot be upgraded after another writer commits.',
                  }[id],
                ][hint - 1]
              }
            </p>
          )}
        </>
      ) : (
        <>
          <h2>
            {result.score}/10 · {result.mastery ? 'Mastered' : 'Practice again'}
          </h2>
          {[...a].map((x, i) => (
            <p key={i}>
              {x === q[10][i] ? '✓' : '×'} {q[i + 1]} · You chose{' '}
              {x === '-' ? 'skip' : +x ? 'yes' : 'no'} · Correct {+q[10][i] ? 'yes' : 'no'}
            </p>
          ))}
          <button
            onClick={() => {
              set('')
              h(0)
              save('hint' + id, 0)
              save('draft' + id, '')
            }}
          >
            Retry
          </button>
          <a href={link('lab/' + id + '/v1')}>Review evidence</a>
        </>
      )}
    </section>
  )
}
function Board({ frames, n, seek, label }) {
  const f = frames[n]
  return (
    <section>
      <small>{label}</small>
      {f ? (
        <>
          <h2 aria-live="polite">{f.title}</h2>
          <Evidence id={id} frames={frames} n={n} seek={seek} />
          <details>
            <summary>Inspector</summary>
            <code>{f.sql || 'Initial state'}</code>
          </details>
          {frames.slice(0, n + 1).map((r, i) => (
            <button
              className="event"
              aria-current={n === i ? 'step' : undefined}
              key={i}
              onClick={() => seek(i)}
            >
              {i} {r.title}
            </button>
          ))}
        </>
      ) : (
        <p>No matching turn</p>
      )}
    </section>
  )
}
function Player({ t }) {
  const data = labs[id],
    keys = Object.keys(data)
  const [r, select] = useState(Number(params.get('run') || 0)),
    [n, set] = useState(Number(params.get('step') || 0)),
    [play, toggle] = useState(false),
    [compare, c] = useState(''),
    [guess, g] = useState('')
  const frames = data[keys[r]],
    end = (frames?.length || 0) - 1
  const valid =
    !!frames &&
    n <= end &&
    [...params].every(
      ([k, x]) =>
        ((file && k === 'page') || (['run', 'step'].includes(k) && /^(0|[1-9]\d*)$/.test(x))) &&
        params.getAll(k).length === 1,
    )
  const url = link(path) + (file ? '&' : '?') + 'run=' + r + '&step=' + n
  function branch(i) {
    const next = data[keys[i]]
    let shared = 0
    while (
      shared <= n &&
      next[shared] &&
      JSON.stringify(next[shared]) === JSON.stringify(frames[shared])
    )
      shared++
    select(i)
    seek(Math.max(0, shared - 1))
    c('')
  }
  function seek(i) {
    g('')
    toggle(false)
    set(i)
  }
  useEffect(() => {
    if (valid) {
      window.history.replaceState(null, '', url)
      save('recent', url)
    }
  }, [url, valid])
  useEffect(() => {
    const pause = () => toggle(false)
    document.addEventListener('visibilitychange', pause)
    const timer =
      play &&
      setTimeout(() => {
        if (n < end) set(n + 1)
        if (n + 1 >= end || frames[n + 1]?.edges?.length === 1 || frames[n + 1]?.title.includes('lost'))
          pause()
      }, 1400)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', pause)
    }
  }, [play, n, end, frames])
  if (!valid)
    return (
      <p>
        Invalid replay. <a href={link(path)}>Start again</a>
      </p>
    )
  const other = data[compare],
    diff = frames.findIndex((f, i) => f.title !== other?.[i]?.title || f.state !== other?.[i]?.state)
  return (
    <>
      <label>
        {t('Scenario', 'प्रयोग')}{' '}
        <select
          value={r}
          onChange={(e) => {
            branch(+e.target.value)
          }}
        >
          {keys.map((k, i) => (
            <option value={i} key={k}>
              {k}
            </option>
          ))}
        </select>
      </label>
      <div>
        <button disabled={!n} onClick={() => seek(n - 1)}>
          ← {t('Previous', 'पीछे')}
        </button>
        <button
          className="go"
          onClick={() => {
            if (n === end) set(0)
            toggle(!play)
          }}
        >
          {play ? t('Pause', 'रोकें') : n === end ? 'Replay' : t('Play', 'चलाएँ')}
        </button>
        <button disabled={n === end} onClick={() => seek(n + 1)}>
          {t('Next', 'आगे')} →
        </button>{' '}
        <span style={{ whiteSpace: 'nowrap' }}>
          {n} / {end}
        </span>
      </div>
      <input
        aria-label="Turn"
        type="range"
        min="0"
        max={end}
        value={n}
        onChange={(e) => seek(+e.target.value)}
      />
      <Decisions id={id} keys={keys} r={r} n={n} frames={frames} branch={branch} />
      <div className="boards">
        <Board
          frames={frames}
          n={n}
          seek={seek}
          label={
            id === 'delivery' ? 'Simulated · one intent, atomic store' : 'Recorded · committed state'
          }
        />
        {other && (
          <Board
            frames={other}
            n={n}
            seek={seek}
            label={(id === 'delivery' ? 'Simulated · ' : 'Recorded · ') + compare}
          />
        )}
      </div>
      {frames[n].edges?.length === 1 && (
        <p>
          {t('Who can still proceed?', 'कौन आगे बढ़ सकता है?')}{' '}
          {['A', 'B'].map((x) => (
            <button key={x} onClick={() => g(x)}>
              {x}
            </button>
          ))}{' '}
          {guess &&
            (frames[n].edges[0].startsWith(guess)
              ? 'That session is waiting.'
              : 'Yes · the holder can proceed.')}
        </p>
      )}
      {id === 'inventory' && (
        <p>
          {keys[r].includes('PostgreSQL') && keys[r].includes('Read Uncommitted')
            ? 'PostgreSQL treats Read Uncommitted as Read Committed. '
            : ''}
          {keys[r].includes('Locking') ? 'Locking read' : 'Plain read'} · One observed schedule. Unlisted
          combinations are unrecorded.
        </p>
      )}
      <label>
        Compare{' '}
        <select
          value={compare}
          onChange={(e) => {
            toggle(false)
            c(e.target.value)
          }}
        >
          <option value="">Off</option>
          {keys
            .filter(
              (k) =>
                k !== keys[r] && (id === 'transfers' || k.split(' · ')[0] === keys[r].split(' · ')[0]),
            )
            .map((k) => (
              <option key={k}>{k}</option>
            ))}
        </select>
      </label>
      {other &&
        (diff < 0 ? (
          'Same observations through this run'
        ) : (
          <button onClick={() => seek(diff)}>First difference · {diff}</button>
        ))}
      <div>
        <button onClick={() => seek(0)}>Reset</button>
        <button onClick={() => seek(end)}>Run to end</button>
        <button
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(location.href)
            } catch {
              prompt('Copy replay', location.href)
            }
          }}
        >
          Copy replay
        </button>
        <button onClick={() => window.print()}>Print</button>
      </div>
      <Replay
        id={id}
        keys={keys}
        data={data}
        run={keys[r]}
        n={n}
        restore={(i, j) => {
          select(i)
          seek(j)
          c('')
          g('')
        }}
      />
      <a href={link('challenge/' + id + '/v1')}>Start challenge →</a>
    </>
  )
}
export default function Labs() {
  useEffect(() => {
    document.documentElement.dataset.theme = window.matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light'
  }, [])
  const [hi, set] = useState(() => get('hi') === true)
  const t = (a, b) => (hi ? b : a)
  const title = (i) => (hi ? hindi : titles)[i]
  const ids = Object.keys(labs)
  return (
    <main className="labs" lang={hi ? 'hi' : 'en'}>
      <nav>
        <a href={file ? location.pathname : '/'}>तालमेल</a>{' '}
        <a href={link('labs')}>{t('Explore labs', 'प्रयोग')}</a> <a href={link('teach')}>Teach</a>{' '}
        {!file && <a href="/classroom">Classroom</a>}{' '}
        <button
          onClick={() => {
            save('hi', !hi)
            set(!hi)
          }}
        >
          {hi ? 'English' : 'हिन्दी'}
        </button>
      </nav>
      {['labs', 'teach'].includes(mode) ? (
        <>
          <h1>
            {mode === 'teach'
              ? 'Project a question'
              : t('Find the failure. Prove the fix.', 'गलती खोजें। सुधार साबित करें।')}
          </h1>
          {mode === 'teach' && <Projection catalog={t(questions, translated)} />}
          {mode !== 'teach' &&
            get('recent')?.match?.(/^(\/|\?page=)lab\/[a-z-]+\/v1[?&]run=\d+&step=\d+$/) && (
              <a href={get('recent')}>Resume →</a>
            )}
          <div className="boards">
            {ids.map((k, i) => (
              <section key={k}>
                <small>
                  0{i + 1} / {k} · {k === 'delivery' ? 'Simulated' : 'Recorded'}
                </small>
                <h2>{title(i)}</h2>
                <a href={link('lab/' + k + '/v1')}>Explore →</a>
                <a style={{ marginLeft: 16 }} href={link('challenge/' + k + '/v1')}>
                  Challenge
                </a>
                {mode !== 'teach' && get(k)?.length > 0 && (
                  <p>
                    First {get(k)[0].status} {get(k)[0].score}/10 · Latest {get(k).at(-1).score}/10
                  </p>
                )}
              </section>
            ))}
          </div>
          <a href={file ? '?order=ABAB&mode=plain&step=0' : '/lab/last-ticket/v1'}>The last ticket</a>{' '}
          <button
            onClick={() => {
              if (confirm('Clear local practice?')) {
                for (const k of [...ids, ...ids.flatMap((x) => ['draft' + x, 'hint' + x]), 'recent'])
                  save(k, null)
                location.reload()
              }
            }}
          >
            Clear practice
          </button>
        </>
      ) : ['classroom', 'assignment'].includes(mode) && !file ? (
        <Classroom hi={hi} />
      ) : ids.includes(id) && v === 'v1' && extra === undefined ? (
        mode === 'challenge' ? (
          [...params.keys()].some((k) => !file || k !== 'page') ? (
            <p>Invalid challenge link</p>
          ) : (
            <Challenge t={t} />
          )
        ) : (
          <>
            <h1>{title(ids.indexOf(id))}</h1>
            <Player t={t} />
          </>
        )
      ) : (
        <p>Unknown lesson</p>
      )}
    </main>
  )
}
