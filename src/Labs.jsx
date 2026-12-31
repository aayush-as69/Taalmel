import { unpack } from './catalog'
import { Rubric, breakdown } from './Rubric'
import Inventory from './Inventory'
import { changeLanguage, hindiEnabled } from './locale'
import { msg } from './locale.js'
import cases from './cases.json'
import Network from './Network'
import { align, position } from './compare'
import { Evidence, Decisions } from './Evidence'
import { Projection, Replay } from './Replay'
import translated from './hi.json'
import { useState, useEffect } from 'react'
import transfers from './data/transfers.json?raw'
import inventory from './data/inventory.json?raw'
import wal from './data/sqlite-wal.json?raw'
import questions from './questions.json'
import { delivery, grade } from './model'
import Classroom from './Classroom'
import './labs.css'
const labs = {
  transfers: unpack(transfers, 9),
  inventory: unpack(inventory, 27),
  delivery,
  'sqlite-wal': unpack(wal, 3),
}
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
  ['labs', 'teach', 'classroom', 'challenge', 'assignment', 'simulation'].includes(mode) ||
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
function Progress({ lesson, t }) {
  return ['', '-m7'].map((suffix) => {
    const key = lesson + suffix,
      history = get(key),
      draft = get('draft' + key)
    const href = link('challenge/' + lesson + '/v1') + (suffix ? (file ? '&' : '?') + 'case=m7' : '')
    if (!Array.isArray(history) || !history.length) {
      return typeof draft === 'string' && draft.length > 0 && draft.length < 9 ? (
        <a key={key} href={href}>
          {t('Resume challenge', 'चुनौती जारी रखें')} {draft.length}/9
        </a>
      ) : null
    }
    const last = history.at(-1)
    if (!history[0] || !last) return null
    const needs =
      last.breakdown &&
      Object.entries(last.breakdown)
        .filter(([k, v]) => v < { predict: 2, diagnose: 3, repair: 3, transfer: 2 }[k])
        .map(([k]) => k)
    return (
      <details key={key}>
        <summary>
          {suffix ? t('Transfer case', 'नया उदाहरण') : t('Initial case', 'पहला उदाहरण')} · {last.score}
          /10
        </summary>
        <p>
          {t('First', 'पहला')} {history[0].score}/10 · {msg(history[0].status)}
        </p>
        {needs?.length > 0 && (
          <p>
            {t('Practice', 'अभ्यास')} · {needs.map(msg).join(', ')}
          </p>
        )}
        <a href={href}>{t('Try again', 'फिर प्रयास करें')}</a>
        <ol>
          {history.map((entry, i) => (
            <li key={i}>
              {entry.score}/10 · {msg(entry.status)}{' '}
              {entry.completed &&
                new Date(entry.completed).toLocaleDateString(hindiEnabled() ? 'hi-IN' : 'en-IN')}
            </li>
          ))}
        </ol>
      </details>
    )
  })
}
function Challenge({ t }) {
  const alternate = params.get('case') === 'm7',
    slot = alternate ? id + '-m7' : id
  const [english, hindi] = alternate ? cases[id] : [questions[id], translated[id]]
  const q = [...t(english.slice(0, 10), hindi), english[10]],
    [a, set] = useState(() => {
      const draft = get('draft' + slot)
      return typeof draft === 'string' && /^[01-]{1,8}$/.test(draft) ? draft : ''
    }),
    [hint, h] = useState(() => Number(get('hint' + slot)) || 0),
    [history, keep] = useState(() => (Array.isArray(get(slot)) ? get(slot) : []))
  const result = grade(q[10], a)
  function answer(x) {
    const next = a + x
    save('draft' + slot, next)
    if (next.length === 9) {
      const list = [
        ...history,
        {
          a: next,
          hint,
          breakdown: breakdown(next, q[10]),
          completed: Date.now(),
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
      save(slot, list)
      keep(list)
    }
    set(next)
  }
  return (
    <section>
      <strong>
        {msg('Challenge ·')} {msg(id)} · {a.length}/9
      </strong>
      <h2>{q[0]}</h2>
      {a.length < 9 ? (
        <>
          <p>{q[a.length + 1]}</p>
          <button onClick={() => answer('1')}>{t('Yes', 'हाँ')}</button>
          <button onClick={() => answer('0')}>{t('No', 'नहीं')}</button>
          <button onClick={() => answer('-')}>{msg('Skip')}</button>
          <button
            disabled={hint >= 3}
            onClick={() => {
              save('hint' + slot, hint + 1)
              h(hint + 1)
            }}
          >
            {msg('Hint')}
          </button>
          {hint > 0 && (
            <p>
              {
                [
                  msg('Separate the request from the committed change.'),
                  {
                    'last-ticket': msg('Check when B reads the seat count.'),
                    transfers: msg('Draw an arrow from each waiter to the current holder.'),
                    inventory: msg('Check B’s read before A rolls back.'),
                    delivery: msg('Check the original request ID in the store.'),
                    'sqlite-wal': msg('Find the point where A ends the transaction.'),
                  }[id],
                  {
                    'last-ticket': msg('A receipt must follow a successful guarded change.'),
                    transfers: msg(
                      'One arrow still lets the holder proceed. A closed loop prevents progress.',
                    ),
                    inventory: msg(
                      'At Read Uncommitted InnoDB can return a value that is later rolled back.',
                    ),
                    delivery: msg(
                      'Store the ID, effect and receipt together. Reuse the ID for a retry.',
                    ),
                    'sqlite-wal': msg(
                      'A new transaction can see the commit. An old snapshot cannot be upgraded after another writer commits.',
                    ),
                  }[id],
                ][hint - 1]
              }
            </p>
          )}
        </>
      ) : (
        <>
          <h2>
            {result.score}/10 · {msg(result.mastery ? 'Mastered' : 'Practice again')}
          </h2>
          <Rubric value={breakdown(a, q[10])} id={id} alternate={alternate} />
          {[...a].map((x, i) => (
            <p key={i}>
              {x === q[10][i] ? '✓' : '×'} {q[i + 1]} {msg('· You chose')}{' '}
              {x === '-' ? t('skip', 'छोड़ा') : +x ? t('yes', 'हाँ') : t('no', 'नहीं')} {msg('· Correct')}{' '}
              {+q[10][i] ? t('yes', 'हाँ') : t('no', 'नहीं')}
            </p>
          ))}
          <button
            onClick={() => {
              set('')
              h(0)
              save('hint' + slot, 0)
              save('draft' + slot, '')
            }}
          >
            {msg('Retry')}
          </button>
          <p>
            <a
              href={link('challenge/' + id + '/v1') + (alternate ? '' : (file ? '&' : '?') + 'case=m7')}
            >
              {t('Try another case', 'दूसरा उदाहरण')}
            </a>
          </p>
          <a
            href={
              id === 'last-ticket' && file ? '?order=ABAB&mode=lock&step=2' : link('lab/' + id + '/v1')
            }
          >
            {msg('Review evidence')}
          </a>
        </>
      )}
    </section>
  )
}
function Board({ frames, n, seek, label }) {
  const f = frames[n]
  return (
    <section>
      <small>{msg(label)}</small>
      {f ? (
        <>
          <h2 aria-live="polite">{msg(f.title)}</h2>
          <Evidence id={id} frames={frames} n={n} seek={seek} />
          <details>
            <summary>{msg('Inspector')}</summary>
            <code>{(id === 'delivery' ? msg(f.sql) : f.sql) || msg('Initial state')}</code>
          </details>
          {frames.slice(0, n + 1).map((r, i) => (
            <button
              disabled={!r}
              className="event"
              aria-current={n === i ? 'step' : undefined}
              key={i}
              onClick={() => seek(i)}
            >
              {i} {msg(r?.title || msg('No request at this checkpoint'))}
            </button>
          ))}
        </>
      ) : (
        <p>{msg('No matching request. This action is delayed or absent in this run.')}</p>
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
    [compare, c] = useState(() => (params.has('compare') ? keys[Number(params.get('compare'))] : '')),
    [guess, g] = useState('')
  const raw = data[keys[r]],
    { left: frames, right: other, diff } = align(raw || [], data[compare]),
    actual = position(frames, n),
    end = (frames?.length || 0) - 1
  const valid =
    !!raw &&
    (!params.has('compare') || Number(params.get('compare')) < keys.length) &&
    (!compare ||
      (compare !== keys[r] &&
        (id === 'transfers' || compare.split(' · ')[0] === keys[r].split(' · ')[0]))) &&
    n <= end &&
    [...params].every(
      ([k, x]) =>
        ((file && k === 'page') ||
          (['run', 'step', 'compare'].includes(k) && /^(0|[1-9]\d*)$/.test(x))) &&
        params.getAll(k).length === 1,
    )
  const url =
    link(path) +
    (file ? '&' : '?') +
    'run=' +
    r +
    '&step=' +
    n +
    (compare ? '&compare=' + keys.indexOf(compare) : '')
  function branch(i) {
    const next = data[keys[i]]
    let shared = 0
    while (
      shared <= actual &&
      next[shared] &&
      JSON.stringify(next[shared]) === JSON.stringify(raw[shared])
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
      try {
        window.history.replaceState(null, '', url)
      } catch {
        /* restricted file viewer */
      }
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
        {msg('Invalid replay.')} <a href={link(path)}>{msg('Start again')}</a>
      </p>
    )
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
              {msg(k)}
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
          {play ? t('Pause', 'रोकें') : n === end ? msg('Replay') : t('Play', 'चलाएँ')}
        </button>
        <button disabled={n === end} onClick={() => seek(n + 1)}>
          {t('Next', 'आगे')} →
        </button>{' '}
        <span style={{ whiteSpace: 'nowrap' }}>
          {n} / {end}
        </span>
      </div>
      <input
        aria-label={msg('Turn')}
        type="range"
        min="0"
        max={end}
        value={n}
        onChange={(e) => seek(+e.target.value)}
      />
      {id === 'delivery' && (
        <p>
          <a href={link('simulation')}>{msg('Inject faults step by step →')}</a>
        </p>
      )}
      {id === 'inventory' && (
        <Inventory
          key={keys[r]}
          t={t}
          name={keys[r]}
          keys={keys}
          branch={branch}
          frames={frames}
          n={n}
        />
      )}
      <Decisions id={id} keys={keys} r={r} n={actual} frames={raw} branch={branch} />
      <div className="boards">
        <Board
          frames={frames}
          n={n}
          seek={seek}
          label={
            id === 'delivery'
              ? msg('Simulated · one intent, atomic store')
              : msg('Recorded · committed state')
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
      {frames[n]?.edges?.length === 1 && (
        <p>
          {t('Who can still proceed?', 'कौन आगे बढ़ सकता है?')}{' '}
          {['A', 'B'].map((x) => (
            <button key={x} onClick={() => g(x)}>
              {x}
            </button>
          ))}{' '}
          {guess &&
            (frames[n]?.edges[0].startsWith(guess)
              ? msg('That session is waiting.')
              : msg('Yes · the holder can proceed.'))}
        </p>
      )}
      {id === 'inventory' && (
        <p>
          {keys[r].includes('PostgreSQL') && keys[r].includes('Read Uncommitted')
            ? msg('PostgreSQL treats Read Uncommitted as Read Committed. ')
            : ''}
          {keys[r].includes('Locking') ? msg('Locking read') : msg('Plain read')}{' '}
          {msg('· One observed schedule. Unlisted combinations are unrecorded.')}
        </p>
      )}
      <label>
        {msg('Compare')}{' '}
        <select
          value={compare}
          onChange={(e) => {
            const next = e.target.value
            seek(align(raw, data[next]).left.indexOf(raw[actual]))
            c(next)
          }}
        >
          <option value="">{msg('Off')}</option>
          {keys
            .filter(
              (k) =>
                k !== keys[r] && (id === 'transfers' || k.split(' · ')[0] === keys[r].split(' · ')[0]),
            )
            .map((k) => (
              <option key={k} value={k}>
                {msg(k)}
              </option>
            ))}
        </select>
      </label>
      {other &&
        (diff < 0 ? (
          msg('Same observations through this run')
        ) : (
          <button onClick={() => seek(diff)}>
            {msg('First difference ·')} {diff}
          </button>
        ))}
      <div>
        <button onClick={() => seek(0)}>{msg('Reset')}</button>
        <button onClick={() => seek(end)}>{msg('Run to end')}</button>
        <button
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(location.href)
            } catch {
              prompt(msg('Copy replay'), location.href)
            }
          }}
        >
          {msg('Copy replay')}
        </button>
        <button onClick={() => window.print()}>{msg('Print')}</button>
      </div>
      <Replay
        id={id}
        keys={keys}
        data={data}
        run={keys[r]}
        n={actual}
        restore={(i, j) => {
          select(i)
          seek(j)
          c('')
          g('')
        }}
      />
      <a href={link('challenge/' + id + '/v1')}>{msg('Start challenge →')}</a>
      {n === end && (
        <p>
          <a
            href={link(
              'lab/' +
                {
                  transfers: 'inventory',
                  inventory: 'delivery',
                  delivery: 'sqlite-wal',
                  'sqlite-wal': 'transfers',
                }[id] +
                '/v1',
            )}
          >
            {t('Next experiment →', 'अगला प्रयोग →')}
          </a>
        </p>
      )}
    </>
  )
}
export default function Labs() {
  useEffect(() => {
    document.documentElement.dataset.theme = window.matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light'
  }, [])
  const hi = hindiEnabled()
  const t = (a, b) => (hi ? b : a)
  const title = (i) => (hi ? hindi : titles)[i]
  const ids = Object.keys(labs),
    allSlots = Object.keys(questions).flatMap((x) => [x, x + '-m7'])
  return (
    <main className="labs" lang={hi ? 'hi' : 'en'}>
      <a className="skip-link" href="#experiment-body">
        {msg('Skip to player')}
      </a>
      <nav>
        <a href={file ? location.pathname : '/'}>तालमेल</a>{' '}
        <a href={link('labs')}>{t('Explore labs', 'प्रयोग')}</a>{' '}
        <a href={link('teach')}>{msg('Teach')}</a> {!file && <a href="/classroom">{msg('Classroom')}</a>}{' '}
        <button
          onClick={() => {
            changeLanguage()
          }}
        >
          {hi ? 'English' : 'हिन्दी'}
        </button>
      </nav>
      <div id="experiment-body" tabIndex={-1} />
      {mode === 'simulation' ? (
        <Network link={link} />
      ) : ['labs', 'teach'].includes(mode) ? (
        <>
          <h1>
            {mode === 'teach'
              ? msg('Project a question')
              : t('Find the failure. Prove the fix.', 'गलती खोजें। सुधार साबित करें।')}
          </h1>
          {mode === 'teach' && <Projection catalog={t(questions, translated)} />}
          {mode !== 'teach' &&
            get('recent')?.match?.(
              /^(\/|\?page=)lab\/[a-z-]+\/v1[?&]run=\d+&step=\d+(&compare=\d+)?$/,
            ) && <a href={get('recent')}>{msg('Resume →')}</a>}
          <div className="boards">
            {ids.map((k, i) =>
              !labs[k] ? null : (
                <section key={k}>
                  <small>
                    0{i + 1} / {msg(k)} · {k === 'delivery' ? msg('Simulated') : msg('Recorded')}
                  </small>
                  <h2>{title(i)}</h2>
                  <a href={link('lab/' + k + '/v1')}>{msg('Explore →')}</a>
                  <a style={{ marginLeft: 16 }} href={link('challenge/' + k + '/v1')}>
                    {msg('Challenge')}
                  </a>
                  {mode !== 'teach' && <Progress lesson={k} t={t} />}
                </section>
              ),
            )}
          </div>
          {mode !== 'teach' && <Progress lesson="last-ticket" t={t} />}
          <a href={link('challenge/last-ticket/v1')}>{msg('Ticket challenge')}</a> ·{' '}
          <a href={file ? '?order=ABAB&mode=plain&step=0' : '/lab/last-ticket/v1'}>
            {msg('The last ticket')}
          </a>{' '}
          <button
            onClick={() => {
              if (confirm(msg('Clear local practice?'))) {
                for (const k of [
                  ...allSlots,
                  ...allSlots.flatMap((x) => ['draft' + x, 'hint' + x]),
                  'recent',
                ])
                  save(k, null)
                location.reload()
              }
            }}
          >
            {msg('Clear practice')}
          </button>
        </>
      ) : ['classroom', 'assignment'].includes(mode) && !file ? (
        <Classroom hi={hi} assignment={mode === 'assignment' ? id : null} />
      ) : (ids.includes(id) || (mode === 'challenge' && id === 'last-ticket')) &&
        v === 'v1' &&
        extra === undefined ? (
        id !== 'last-ticket' && !labs[id] ? (
          <p role="alert">
            {msg('Recording unavailable')} <a href={link('labs')}>{msg('Explore labs')}</a>
          </p>
        ) : mode === 'challenge' ? (
          [...params].some(
            ([k, x]) =>
              params.getAll(k).length !== 1 || !((file && k === 'page') || (k === 'case' && x === 'm7')),
          ) ? (
            <p>{msg('Invalid challenge link')}</p>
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
        <p>{msg('Unknown lesson')}</p>
      )}
    </main>
  )
}
