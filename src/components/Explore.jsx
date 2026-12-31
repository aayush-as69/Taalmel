import { hindiEnabled, msg } from '../locale.js'
import { useState } from 'react'
import { Lightbulb, Network, Table2, ChevronDown, CheckCheck, BookOpenCheck } from 'lucide-react'
import { ORDERS, MODES, EDGES, getRun, findFailure, selectFrame } from '../engine/index.js'
import { strategies, buyers } from '../lessons/ticket.js'

function Matrix({ state, open, db }) {
  return (
    <details className="panel disclosure">
      <summary>
        <Table2 />
        {msg('Compare all six orders')}
        <ChevronDown />
      </summary>
      <div className="explore-body">
        <p>
          {msg(
            'Choose a cell to open that result. Each cell shows the number of bookings and who received them.',
          )}
        </p>
        <table className="matrix">
          <thead>
            <tr>
              <th scope="col">{msg('Order')}</th>
              {MODES.map((m) => (
                <th scope="col" key={m}>
                  {strategies[m]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ORDERS.map((order) => (
              <tr key={order}>
                <th scope="row">{order}</th>
                {MODES.map((mode) => {
                  const end = selectFrame(getRun(db, mode, order), 4)
                  return (
                    <td key={mode}>
                      <button
                        aria-label={`${order}, ${strategies[mode]}, ${end.confirmed.length} · ${end.confirmed.join(' + ')}`}
                        className={end.conserved ? '' : 'over'}
                        aria-pressed={state.order === order && state.mode === mode}
                        onClick={() => open(order, mode)}
                      >
                        {end.confirmed.length} · {end.confirmed.join(' + ')}
                      </button>
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
        <p className="quiet">
          {msg(
            'The six orders cover two actions per buyer. They do not measure how often a real booking service would oversell.',
          )}
        </p>
      </div>
    </details>
  )
}

// Coordinates are only for presentation. The edges and highlighted route
// come from the same legal swaps used in the order editor.
const positions = {
  AABB: [10, 50],
  ABAB: [30, 50],
  ABBA: [50, 22],
  BAAB: [50, 78],
  BABA: [70, 50],
  BBAA: [90, 50],
}
function Graph({ order, path, choose }) {
  return (
    <div className="graph" role="group" aria-label={msg('Adjacent swaps. Select an order to try it.')}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        {EDGES.map(([a, b]) => {
          const highlighted =
            path.includes(a) && path.includes(b) && Math.abs(path.indexOf(a) - path.indexOf(b)) === 1
          return (
            <line
              key={a + b}
              x1={positions[a][0]}
              y1={positions[a][1]}
              x2={positions[b][0]}
              y2={positions[b][1]}
              className={highlighted ? 'lit' : ''}
              vectorEffect="non-scaling-stroke"
            />
          )
        })}
      </svg>
      {ORDERS.map((o) => (
        <button
          key={o}
          aria-pressed={order === o}
          className={path.includes(o) ? 'lit' : ''}
          style={{ left: positions[o][0] + '%', top: positions[o][1] + '%' }}
          onClick={() => choose(o)}
          aria-label={o}
        >
          <span aria-hidden="true">
            {[...o].map((id, i) => (
              <span key={i} className={id}>
                {id}
              </span>
            ))}
          </span>
        </button>
      ))}
    </div>
  )
}

function Search({ db, state, change }) {
  const [stage, setStage] = useState(0)
  const { order, mode } = state
  const result = findFailure(db, mode, order)
  const { explored, path, swaps, complete, capped } = result
  const edge = swaps[0]
  const noFailure = !path.length
  const outcome = capped
    ? 'Search stopped. Untested orders remain unknown.'
    : complete && noFailure
      ? 'All six tested orders passed.'
      : !swaps.length
        ? 'This order already oversells. No swap needed.'
        : `Inspect turns ${edge + 1} and ${edge + 2}. What if the other buyer went first?`
  return (
    <div className="explore-body">
      <p>
        {hindiEnabled() ? (
          <>
            क्या <strong>“{strategies[mode]}”</strong> में एक ही टिकट दो बार बिक सकता है? अगर हाँ, तो इसके लिए
            कम से कम कितनी बार अनुरोधों की जगह बदलनी होगी? हर रेखा दो पड़ोसी अनुरोधों की जगह बदलने का संकेत है।
          </>
        ) : (
          <>
            Find the fewest swaps that cause an oversale under{' '}
            <strong>{strategies[mode].toLowerCase()}</strong>. Each line swaps two adjacent requests.
          </>
        )}
      </p>
      <Graph order={order} path={stage === 2 ? path : []} choose={change} />
      <ul className="sr">
        {EDGES.map(([a, b]) => (
          <li key={a + b}>{hindiEnabled() ? `${a} और ${b} आपस में जुड़े हैं।` : `${a} connects to ${b}`}</li>
        ))}
      </ul>
      {stage > 0 && (
        <div role="status" className="search-result">
          <strong>{msg(outcome)}</strong>
          {stage === 2 && swaps.length > 0 && (
            <p>
              {path.join(' → ')} · {swaps.length} {msg(swaps.length === 1 ? 'swap' : 'swaps')}
            </p>
          )}
          <p>
            {hindiEnabled()
              ? `ब्रेड्थ-फ़र्स्ट सर्च (BFS) से जाँचे गए क्रम · ${explored}/6`
              : `Checked ${explored} of 6 orders using breadth-first search.`}
          </p>
        </div>
      )}
      <div className="flex">
        <button className="btn outline" onClick={() => setStage(1)}>
          <Lightbulb />
          {msg('Hint')}
        </button>
        <button className="btn outline" onClick={() => setStage(2)}>
          {msg('Reveal path')}
        </button>
        {stage === 2 && swaps.length > 0 && (
          <button className="btn primary" onClick={() => change(path.at(-1))}>
            {msg('Apply')}
          </button>
        )}
      </div>
    </div>
  )
}

function Challenge({ db, open }) {
  const [answers, setAnswers] = useState({})
  const [revealed, setRevealed] = useState(false)
  const modes = ['lock', 'guard']
  return (
    <div className="explore-body">
      <p>{msg('A checks, B checks, B tries to finish, then A finishes. Who gets the ticket?')}</p>
      {modes.map((m) => (
        <div className="quiz" key={m} role="group" aria-label={strategies[m]}>
          <strong>{strategies[m]}</strong>
          {buyers.map((id) => (
            <button
              key={id}
              className="btn outline"
              aria-pressed={answers[m] === id}
              onClick={() => {
                setAnswers({ ...answers, [m]: id })
                setRevealed(false)
              }}
            >
              {msg('Buyer')} {id}
            </button>
          ))}
        </div>
      ))}
      <button
        className="btn primary"
        disabled={!answers.lock || !answers.guard}
        onClick={() => setRevealed(true)}
      >
        <CheckCheck />
        {msg('Check predictions')}
      </button>
      {revealed && (
        <div className="solutions" role="status">
          {modes.map((mode) => {
            const run = getRun(db, mode, 'ABBA')
            const turn = run.frames.findIndex((f) => f.events.some((e) => e[1] === 'booked')) + 1
            const who = run.frames.at(-1).confirmed[0]
            return (
              <div key={mode}>
                <strong>
                  {strategies[mode]} · {answers[mode] === who ? msg('Correct') : msg('Try again')}
                </strong>
                <p>
                  {mode === 'lock'
                    ? who + msg(' read first and kept the lock. B’s finish waited in the queue.')
                    : who + msg(' made the first successful update. A’s later update changed no row.')}
                </p>
                <button className="link" onClick={() => open('ABBA', mode, turn)}>
                  {hindiEnabled()
                    ? `चरण ${turn} में ${who} की बुकिंग देखें`
                    : `See ${who} book on turn ${turn}`}
                </button>
              </div>
            )
          })}
          <p className="quiet">
            {msg('Both fixes protect this ticket count. Neither guarantees a fair queue.')}
          </p>
        </div>
      )}
    </div>
  )
}

export default function Explore({ state, db, act }) {
  function focus() {
    document.getElementById('player').focus({ preventScroll: true })
    document.getElementById('player').scrollIntoView({ block: 'start' })
  }
  function open(order, mode, step = 4) {
    act('open', { order, mode, step })
    focus()
  }
  function change(order) {
    act('order', { order })
    focus()
  }
  return (
    <section
      className="explore"
      aria-label={msg('Explore the experiment')}
      onClickCapture={(e) => {
        if (e.target.closest('summary')) act('pause')
      }}
    >
      <details className="panel disclosure">
        <summary>
          <Network />
          {msg('Find the smallest change')}
          <ChevronDown />
        </summary>
        <Search key={state.order + state.mode} db={db} state={state} change={change} />
      </details>
      <Matrix state={state} open={open} db={db} />
      <details className="panel disclosure">
        <summary>
          <BookOpenCheck />
          {msg('Who gets the ticket in ABBA under each fix?')}
          <ChevronDown />
        </summary>
        <Challenge db={db} open={open} />
      </details>
    </section>
  )
}
