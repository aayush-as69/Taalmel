import { Rubric } from './Rubric'
import { formatDate, msg } from './locale.js'
import { useState, useEffect } from 'react'
async function api(op, data = {}) {
  const response = await fetch('/api/v1/' + op, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Taalmel': '1' },
    body: JSON.stringify(data),
  }).catch(() => {
    throw Error('Request failed · check access and connection')
  })
  const reason = {
    400: 'Check the form fields and try again.',
    403: 'Access denied. Check your class or invitation.',
    429: 'Too many requests. Try again in a minute.',
    503: 'Classroom temporarily unavailable. Try again later.',
  }[response.status]
  if (reason) throw Error(reason)
  if (response.status === 401 && op === 'login')
    throw Error('Sign-in failed. Check your username and password.')
  if (response.status === 409 && op === 'register')
    throw Error('Could not create account. Try a different username.')
  if (!response.ok)
    throw Error(
      response.status === 401
        ? 'Sign in again'
        : response.status === 409
          ? 'Conflict · check attempts and deadline'
          : 'Request failed · check access and connection',
    )
  return response.json()
}
function Attempt({ task, run, hi }) {
  const [alternate, swap] = useState(false)
  const [initial] = useState(hi)
  const useHindi = (alternate !== (initial !== hi)) !== (task.language === 'hi')
  const inHindi = useHindi && Boolean(task.hindi)
  const q = inHindi ? task.hindi : task.questions
  const [answers, set] = useState(task.draft.answers),
    [busy, lock] = useState(false),
    [error, fail] = useState(''),
    [nonce] = useState(() => task.draft.active || crypto.randomUUID())
  async function answer(x) {
    lock(true)
    try {
      await api('answer', { task: task.id, answers: answers + x, nonce })
      set(answers + x)
      fail('')
    } catch (e) {
      fail(e.message)
    } finally {
      lock(false)
    }
  }
  return (
    <div>
      <p role="status">{error && msg(error) + ' · ' + msg('Reload to recover saved answers.')}</p>
      <button onClick={() => swap(!alternate)}>{useHindi ? 'English questions' : 'हिन्दी में प्रश्न'}</button>
      {(answers.length < 7 || answers.length === 9) && <p lang={inHindi ? 'hi' : 'en'}>{q[0]}</p>}
      {answers.length === 8 && !inHindi && (
        <p className="previous-case" lang="en">
          <strong>Previous question</strong> · {q[8]}
        </p>
      )}
      {answers.length < 9 ? (
        <>
          <p lang={inHindi ? 'hi' : 'en'}>{q[answers.length + 1]}</p>
          {task.hints &&
            (task.draft.assisted ? (
              <p>
                {msg(
                  'Trace each request separately from its durable effect. Check the last committed state before answering.',
                )}
              </p>
            ) : (
              <button onClick={() => run('hint', { task: task.id })}>{msg('Use hint')}</button>
            ))}
          <button disabled={busy} onClick={() => answer('1')}>
            {msg('Yes')}
          </button>
          <button disabled={busy} onClick={() => answer('0')}>
            {msg('No')}
          </button>
        </>
      ) : (
        <button onClick={() => run('submit', { task: task.id, answers, nonce })}>{msg('Submit')}</button>
      )}
    </div>
  )
}
export default function Classroom({ hi, assignment }) {
  const [data, set] = useState(),
    [notice, m] = useState('')
  useEffect(() => {
    api('home')
      .then(set)
      .catch((e) =>
        m(
          e.message === 'Sign in again'
            ? 'Sign in with a connected classroom server.'
            : 'Classroom temporarily unavailable. Try again later.',
        ),
      )
  }, [])
  async function run(op, d) {
    try {
      const result = await api(op, d)
      if (result.csv) {
        const a = document.createElement('a')
        a.href = 'data:text/csv;charset=utf-8,' + encodeURIComponent(result.csv)
        a.download = 'results.csv'
        a.click()
        return
      }
      m(result.receipt || '')
      set(op === 'logout' ? null : await api('home'))
    } catch (e) {
      m(e.message)
    }
  }
  function form(op, fields, extra = {}) {
    return (
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          const values = Object.fromEntries(new FormData(e.target))
          if (fields.some((k) => !values[k].trim())) return m('Check the form fields and try again.')
          if (op === 'register' && values.password.length < 12) return m('Enter at least 12 characters.')
          run(op, { ...values, ...extra })
        }}
      >
        {fields.map((k) => (
          <input
            key={k}
            name={k}
            aria-label={msg(k)}
            placeholder={msg(k)}
            required
            type={k === 'password' ? 'password' : 'text'}
          />
        ))}
        <button>{msg(hi && op === 'feedback' ? 'Save feedback' : op)}</button>
      </form>
    )
  }
  return (
    <>
      <h1>{msg('Classroom')}</h1>
      <p role="status">{typeof notice === 'number' ? msg('Receipt #') + notice : msg(notice)}</p>
      {!data ? (
        <>
          {form('login', ['name', 'password'])}
          <h2>{msg('New learner · 12+ character password')}</h2>
          {form('register', ['name', 'password'])}
        </>
      ) : (
        <>
          {data.user.name} <button onClick={() => run('logout')}>{msg('Sign out')}</button>
          {data.user.teacher ? form('create', ['title']) : form('join', ['invite'])}
          {assignment && !data.rooms.some((r) => r.tasks.some((x) => String(x.id) === assignment)) && (
            <p>{msg('Assignment unavailable. Check membership or sign in again.')}</p>
          )}
          {data.rooms
            .filter((r) => !assignment || r.tasks.some((x) => String(x.id) === assignment))
            .map(({ id: cid, title, invite, expires, members, tasks, admin }) => (
              <section key={cid}>
                <h2>{title}</h2>
                {admin && (
                  <>
                    {['invite', 'revoke', 'export', 'archive'].map((op) => (
                      <button
                        key={op}
                        onClick={() => {
                          if (op !== 'archive' || confirm(msg('Hide class and keep all records?')))
                            run(op, { cid })
                        }}
                      >
                        {msg(hi && op === 'invite' ? 'Create invitation code' : op)}
                      </button>
                    ))}
                    <button
                      onClick={() =>
                        confirm(
                          msg(
                            'Permanently delete this class, all its assignments and all submissions? User accounts remain.',
                          ),
                        ) && run('delete', { cid, confirm: 'DELETE' })
                      }
                    >
                      {msg('Delete class')}
                    </button>
                    <p>
                      {invite} {invite && formatDate(expires)}
                    </p>
                    {members.map(({ who }) => (
                      <p key={who}>
                        {who}{' '}
                        <button
                          onClick={() =>
                            confirm(msg('Remove access and keep work?')) && run('remove', { cid, who })
                          }
                        >
                          {msg('Remove')}
                        </button>
                      </p>
                    ))}
                    <form
                      noValidate
                      onSubmit={(e) => {
                        e.preventDefault()
                        const f = e.target.elements
                        if (!e.target.checkValidity())
                          return m('Use a valid date and a number from 1 to 10.')
                        run('assign', {
                          cid,
                          lesson: f.lesson.value,
                          due: new Date(f.due.value).toISOString(),
                          maximum: +f.maximum.value,
                          release: f.release.value,
                          variant: f.variant.value,
                          language: f.language.value,
                          hints: f.hints.checked,
                        })
                      }}
                    >
                      <select name="lesson" aria-label={msg('Lesson')}>
                        {['transfers', 'inventory', 'delivery', 'sqlite-wal', 'last-ticket'].map((k) => (
                          <option value={k} key={k}>
                            {msg(k)}
                          </option>
                        ))}
                      </select>
                      <label>
                        {msg('Due locally')} <input name="due" type="datetime-local" required />
                      </label>
                      <label>
                        {msg('Attempts')}{' '}
                        <input name="maximum" type="number" min="1" max="10" defaultValue="2" required />
                      </label>
                      <select name="release" aria-label={msg('Release scores')}>
                        <option value="immediate">{msg('Immediate results')}</option>
                        <option value="manual">{msg('After teacher release')}</option>
                      </select>
                      <select name="variant" aria-label={msg('Variation')}>
                        <option value="k4">{msg('Initial case')}</option>
                        <option value="m7">{msg('Transfer case')}</option>
                      </select>
                      <select name="language" aria-label={msg('Default language')}>
                        <option value="en">{msg('English')}</option>
                        <option value="hi">हिन्दी</option>
                      </select>
                      <label>
                        <input type="checkbox" name="hints" />
                        {msg('Allow hints')}
                      </label>
                      <button>{msg('Assign v1')}</button>
                    </form>
                  </>
                )}
                {tasks
                  .filter((x) => !assignment || String(x.id) === assignment)
                  .map((task) => (
                    <article key={task.id}>
                      <h2>
                        <a href={'/assignment/' + task.id}>
                          {msg(task.lesson)} · #{task.id}
                        </a>
                      </h2>
                      {admin && !task.released && (
                        <button onClick={() => run('release', { cid, task: task.id })}>
                          {msg('Release results')}
                        </button>
                      )}
                      {msg('Due')} {formatDate(task.due)} · {task.maximum} {msg('attempts')}
                      {admin && (
                        <p>
                          {msg('Submitted')}{' '}
                          {new Set(task.work.filter((w) => w.id).map((w) => w.who)).size} /{' '}
                          {new Set(task.work.map((w) => w.who)).size}
                        </p>
                      )}
                      {admin && <Review task={task} tasks={tasks} />}
                      {task.work.map((w) => (
                        <div key={w.id || w.who}>
                          {w.who} ·{' '}
                          {w.id
                            ? !admin && !task.released
                              ? msg('Receipt #') + w.id + msg(' · Awaiting release')
                              : '#' +
                                w.id +
                                ' · ' +
                                w.score +
                                '/10 ' +
                                msg(w.mastery ? 'Mastered' : 'Review')
                            : msg('Missing')}{' '}
                          {w.feedback}
                          {w.breakdown && (
                            <Rubric
                              value={w.breakdown}
                              id={task.lesson}
                              alternate={task.variant === 'm7'}
                            />
                          )}
                          {admin && w.id && form('feedback', ['feedback'], { cid, attempt: w.id })}
                        </div>
                      ))}
                      {!admin && task.work.filter((w) => w.id).length < task.maximum && (
                        <Attempt hi={hi} run={run} task={task} key={task.work.at(-1)?.id} />
                      )}
                    </article>
                  ))}
              </section>
            ))}
        </>
      )}
    </>
  )
}

function Review({ task, tasks }) {
  const { prediction, total, transfer, mastery, mistake } = task.review
  if (!total) return <p>{msg('No attempts yet')}</p>
  const prior = tasks
    .filter((x) => x.id < task.id && x.lesson === task.lesson && x.variant !== task.variant)
    .at(-1)
  const first = (rows) =>
    new Map(
      [...rows]
        .reverse()
        .filter((x) => x.id)
        .map((x) => [x.who, x.score]),
    )
  const before = first(prior?.work || []),
    after = first(task.work)
  const matched = [...before.keys()].filter((x) => after.has(x))
  const mean = (m) => (matched.reduce((v, k) => v + m.get(k), 0) / matched.length).toFixed(1)
  const index = mistake[0]?.[0] || 0
  const [run, step] = (task.variant === 'm7'
    ? {
        transfers: index >= 7 ? [0, 4] : [2, 3],
        inventory: index >= 7 ? [5, 3] : index >= 4 ? [13, 4] : [12, 4],
        delivery: index >= 7 ? [3, 3] : [8, 4],
        'sqlite-wal': index >= 7 ? [1, 3] : [2, 2],
      }
    : {
        transfers: [8, index === 0 ? 3 : index < 4 ? 4 : 8],
        delivery: index >= 7 ? [6, 3] : [0, 2],
        inventory: index >= 7 ? [9, 3] : [14, 2],
        'sqlite-wal': index >= 7 ? [2, 2] : [0, 2],
      })[task.lesson] || [0, 0]
  const target =
    task.lesson === 'last-ticket'
      ? '/lab/last-ticket/v1?order=ABAB&mode=plain&step=4'
      : '/lab/' + task.lesson + '/v1?run=' + run + '&step=' + step
  return (
    <>
      <p>
        {msg('First prediction')} {prediction}/{task.review.independent} {msg('· Hints')}{' '}
        {task.review.hinted}/{total} {msg('· First transfer')} {transfer}/{total} {msg('· Mastered')}{' '}
        {mastery}/{total}
      </p>
      {prior && (
        <p>
          {msg('Matched learners')} {matched.length}{' '}
          {matched.length > 0 && (
            <>
              {msg('· First scores')} {mean(before)} → {mean(after)} / 10
            </>
          )}
        </p>
      )}
      {mistake.length > 0 && (
        <a href={target}>
          {msg('Review evidence · most missed question')} {mistake[0][0] + 1} ({mistake[0][1]}/{total})
        </a>
      )}
    </>
  )
}
