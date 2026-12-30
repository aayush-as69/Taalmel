import { useState, useEffect } from 'react'
async function api(op, data = {}) {
  const response = await fetch('/api/v1/' + op, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Taalmel': '1' },
    body: JSON.stringify(data),
  })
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
  const q = hi && task.hindi ? task.hindi : task.questions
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
      fail(e.message + ' · reload to recover saved answers')
    } finally {
      lock(false)
    }
  }
  return (
    <div>
      <p role="status">{error}</p>
      <p>{q[0]}</p>
      {answers.length < 9 ? (
        <>
          <p>{q[answers.length + 1]}</p>
          <button disabled={busy} onClick={() => answer('1')}>
            Yes
          </button>
          <button disabled={busy} onClick={() => answer('0')}>
            No
          </button>
        </>
      ) : (
        <button onClick={() => run('submit', { task: task.id, answers, nonce })}>Submit</button>
      )}
    </div>
  )
}
export default function Classroom({ hi }) {
  const [data, set] = useState(),
    [msg, m] = useState('')
  useEffect(() => {
    api('home')
      .then(set)
      .catch(() => m('Sign in with a connected classroom server.'))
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
      m(result.receipt ? 'Receipt #' + result.receipt : '')
      set(op === 'logout' ? null : await api('home'))
    } catch (e) {
      m(e.message)
    }
  }
  function form(op, fields, extra = {}) {
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault()
          run(op, { ...Object.fromEntries(new FormData(e.target)), ...extra })
        }}
      >
        {fields.map((k) => (
          <input
            key={k}
            name={k}
            aria-label={k}
            placeholder={k}
            required
            type={k === 'password' ? 'password' : 'text'}
          />
        ))}
        <button>{op}</button>
      </form>
    )
  }
  return (
    <>
      <h1>Classroom</h1>
      <p role="status">{msg}</p>
      {!data ? (
        <>
          {form('login', ['name', 'password'])}
          <h2>New learner · 12+ character password</h2>
          {form('register', ['name', 'password'])}
        </>
      ) : (
        <>
          {data.user.name} <button onClick={() => run('logout')}>Sign out</button>
          {data.user.teacher ? form('create', ['title']) : form('join', ['invite'])}
          {data.rooms.map(({ id: cid, title, invite, expires, members, tasks, admin }) => (
            <section key={cid}>
              <h2>{title}</h2>
              {admin && (
                <>
                  {['invite', 'revoke', 'export', 'archive'].map((op) => (
                    <button
                      key={op}
                      onClick={() => {
                        if (op !== 'archive' || confirm('Hide class and keep all records?'))
                          run(op, { cid })
                      }}
                    >
                      {op}
                    </button>
                  ))}
                  <button
                    onClick={() =>
                      confirm(
                        'Permanently delete this class, all its assignments and all submissions? User accounts remain.',
                      ) && run('delete', { cid, confirm: 'DELETE' })
                    }
                  >
                    Delete class
                  </button>
                  <p>
                    {invite} {invite && expires}
                  </p>
                  {members.map(({ who }) => (
                    <p key={who}>
                      {who}{' '}
                      <button
                        onClick={() =>
                          confirm('Remove access and keep work?') && run('remove', { cid, who })
                        }
                      >
                        Remove
                      </button>
                    </p>
                  ))}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault()
                      const f = e.target.elements
                      run('assign', {
                        cid,
                        lesson: f.lesson.value,
                        due: new Date(f.due.value).toISOString(),
                        maximum: +f.maximum.value,
                        release: f.release.value,
                      })
                    }}
                  >
                    <select name="lesson" aria-label="Lesson">
                      {['transfers', 'inventory', 'delivery', 'sqlite-wal'].map((k) => (
                        <option key={k}>{k}</option>
                      ))}
                    </select>
                    <label>
                      Due locally <input name="due" type="datetime-local" required />
                    </label>
                    <label>
                      Attempts{' '}
                      <input name="maximum" type="number" min="1" max="10" defaultValue="2" required />
                    </label>
                    <select name="release" aria-label="Release scores">
                      <option value="immediate">Immediate results</option>
                      <option value="manual">After teacher release</option>
                    </select>
                    <button>Assign v1</button>
                  </form>
                </>
              )}
              {tasks.map((task) => (
                <article key={task.id}>
                  <h2>
                    {task.lesson} · #{task.id}
                  </h2>
                  {admin && !task.released && (
                    <button onClick={() => run('release', { cid, task: task.id })}>
                      Release results
                    </button>
                  )}
                  Due {task.due} · {task.maximum} attempts
                  {admin && (
                    <p>
                      Submitted {new Set(task.work.filter((w) => w.id).map((w) => w.who)).size} /{' '}
                      {new Set(task.work.map((w) => w.who)).size}
                    </p>
                  )}
                  {admin && <Review task={task} />}
                  {task.work.map((w) => (
                    <div key={w.id || w.who}>
                      {w.who} ·{' '}
                      {w.id
                        ? !admin && !task.released
                          ? 'Receipt #' + w.id + ' · Awaiting release'
                          : '#' + w.id + ' · ' + w.score + '/10 ' + (w.mastery ? 'Mastered' : 'Review')
                        : 'Missing'}{' '}
                      {w.feedback}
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

function Review({ task }) {
  const { prediction, total, transfer, mastery, mistake } = task.review
  if (!total) return <p>No attempts yet</p>
  const [run, step] = { transfers: [8, 3], delivery: [0, 2], inventory: [4, 2], 'sqlite-wal': [0, 2] }[
    task.lesson
  ]
  return (
    <>
      <p>
        First prediction {prediction}/{total} · First transfer {transfer}/{total} · Mastered {mastery}/
        {total}
      </p>
      {mistake.length > 0 && (
        <a href={'/lab/' + task.lesson + '/v1?run=' + run + '&step=' + step}>
          Review evidence · most missed question {mistake[0][0] + 1} ({mistake[0][1]}/{total})
        </a>
      )}
    </>
  )
}
