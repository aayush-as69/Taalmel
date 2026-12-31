import { hindiEnabled, msg } from '../locale.js'
import { useState } from 'react'
import { ArrowRight, ChevronDown, CodeXml, Database, TriangleAlert } from 'lucide-react'
import { ORDERS, MODES, getRun, selectFrame } from '../engine/index.js'
import { queries, strategies } from '../lessons/ticket.js'
import { Buyer } from './Art.jsx'
import { ResultArt } from './LandingArt.jsx'
import { Dialog } from './Shared.jsx'

function SqlDialog({ order, close, openLab }) {
  const [mode, setMode] = useState('plain')
  return (
    <Dialog title={msg('Checkout SQL') + ' · ' + order} onDismiss={close}>
      <div className="sql-options" role="group" aria-label={msg('Strategy')}>
        {MODES.map((id) => (
          <button className="btn" key={id} aria-pressed={mode === id} onClick={() => setMode(id)}>
            {strategies[id]}
          </button>
        ))}
      </div>
      <h3>{msg('Check stock')}</h3>
      <pre>
        <code>{mode === 'lock' ? queries.lock : queries.read}</code>
      </pre>
      <h3>{msg('Finish checkout')}</h3>
      <pre>
        <code>{mode === 'guard' ? queries.guard : queries.plain}</code>
      </pre>
      <p>
        {mode === 'guard'
          ? msg('Only insert a booking when the update returns a row.')
          : msg('If the buyer saw a ticket, the app passes that count minus one as %s.')}
      </p>
      <pre>
        <code>{queries.receipt + '\n' + queries.commit}</code>
      </pre>
      <p>
        {msg(
          'The insert uses the buyer’s ID. If no ticket is available, the transaction commits without a booking.',
        )}
      </p>
      <button className="btn primary" onClick={() => openLab(order, mode, 4)}>
        {msg('Open in lab')} <ArrowRight />
      </button>
    </Dialog>
  )
}

function summary(frame, mode, run) {
  const [winner] = frame.confirmed
  const other = winner === 'A' ? 'B' : 'A'
  if (!frame.conserved) return msg('Both buyers read one. Each writes zero and gets a receipt.')
  if (frame.buyers[other].seen === 0) {
    const waited =
      mode === 'lock' && run.frames.some((f) => f.events.some(([, kind]) => kind === 'wait'))
    if (waited)
      return winner + msg(' locks the row first. ') + other + msg(' waits, then sees zero tickets left.')
    return (
      winner + msg(' books before ') + other + msg(' checks. ') + other + msg(' sees no tickets left.')
    )
  }
  return winner + msg(' updates first. By the time ') + other + msg(' tries, the last ticket is gone.')
}

function Comparison({ db, order, mode, openLab }) {
  const run = getRun(db, mode, order)
  const frame = selectFrame(run, 4)
  const [buyer] = frame.confirmed
  return (
    <article className="comparison">
      <ResultArt mode={mode} confirmed={frame.confirmed} />
      <h3>
        <button
          title={
            hindiEnabled()
              ? `“${strategies[mode]}” को प्रयोग में खोलें`
              : `Open ${strategies[mode]} in the lab`
          }
          onClick={() => openLab(order, mode, 4)}
        >
          {strategies[mode]}
          <span className="sr"> {msg('— open result in lab')}</span>
        </button>
      </h3>
      <div className={'verdict ' + (frame.conserved ? buyer : 'oversale')}>
        {frame.conserved ? (
          <>
            <span aria-hidden="true">
              <Buyer id={buyer} />
            </span>{' '}
            {msg('Buyer')} {buyer} {msg('wins')}
          </>
        ) : (
          <>
            <TriangleAlert /> {msg('Both get a ticket')}
          </>
        )}
      </div>
      <p>{summary(frame, mode, run)}</p>
    </article>
  )
}

export default function Experiment({ db, openLab, order, setOrder }) {
  const [sql, setSql] = useState(false)
  const winners = MODES.map((mode) => getRun(db, mode, order).frames.at(-1).confirmed.join(' + '))
  const same = new Set(winners).size === 1
  return (
    <section
      id="experiment"
      className="chapter experiment"
      aria-labelledby="experiment-title"
      tabIndex={-1}
    >
      <div className="home-width">
        <span className="kicker">{msg('Experiment')}</span>
        <h2 id="experiment-title">
          {msg('Same order.')}{' '}
          <em>
            {same
              ? msg('Same winner.')
              : winners[1] === winners[2]
                ? msg('Different results.')
                : msg('Different winners.')}
          </em>
        </h2>
        <p className="lede">
          {msg('Pick a request order to compare three ways to sell the last ticket.')}
        </p>
        <label className="pick-order">
          {msg('Request order')}
          <span className="select">
            <select value={order} onChange={(e) => setOrder(e.target.value)}>
              {ORDERS.map((o) => (
                <option key={o}>{o}</option>
              ))}
            </select>
            <ChevronDown />
          </span>
        </label>
        <div className="sr" role="status">
          {hindiEnabled() ? (
            `${order}। ${MODES.map((mode, i) => `${strategies[mode]} में ${winners[i].replace(' + ', ' और ')} को टिकट मिला।`).join(' ')}`
          ) : (
            <>
              {order}. {MODES.map((mode, i) => strategies[mode] + ' bookings: ' + winners[i]).join('. ')}
            </>
          )}
        </div>
        <div className="comparison-grid">
          {MODES.map((mode) => (
            <Comparison key={mode} {...{ mode, db, order, openLab }} />
          ))}
        </div>
        <div className="experiment-actions">
          <div className="db-record">
            <Database />{' '}
            <span>
              {msg('Recorded on PostgreSQL')} {db.postgres} <span>·</span> {db.isolation}
            </span>
          </div>
          <div className="home-actions">
            <button className="btn primary" onClick={() => openLab(order)}>
              {msg('Open in lab')} <ArrowRight />
            </button>
            <button className="btn outline" onClick={() => setSql(true)}>
              <CodeXml /> {msg('View SQL')}
            </button>
          </div>
        </div>
      </div>
      {sql && <SqlDialog order={order} openLab={openLab} close={() => setSql(false)} />}
    </section>
  )
}
