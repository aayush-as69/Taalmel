import { hindiEnabled, msg } from '../locale.js'
import { ChevronsRight, ChevronDown, CodeXml, LockKeyhole, FileText } from 'lucide-react'
import { explainEvent, describe, effect, strategies, hindiRequest } from '../lessons/ticket.js'
import { selectFrame } from '../engine/index.js'
import { Buyer } from './Art.jsx'

export function Difference({ run, plain, difference, state, act }) {
  if (!state.step || state.mode === 'plain') return null
  const point = difference ? run.frames[difference - 1] : null
  const message = !point
    ? state.step === 4
      ? msg('This order produced identical events under both strategies.')
      : msg('The observations so far match plain read.')
    : `${msg('Plain read')}. ${plain.frames[difference - 1].events.map(describe).join(' ')} ${strategies[state.mode]}. ${point.events.map(describe).join(' ')}`
  return (
    <div className="delta">
      {difference && (
        <button className="link" onClick={() => act('seek', { step: difference })}>
          {hindiEnabled()
            ? `पहला अंतर चरण ${difference} में दिखता है`
            : `First difference at turn ${difference}`}
        </button>
      )}
      <p>{message}</p>
    </div>
  )
}

export default function Inspector({ run, state, act }) {
  const { step, mode } = state
  const current = selectFrame(run, step)
  return (
    <details
      className="panel disclosure"
      onToggle={(event) => {
        if (event.currentTarget.open) act('pause')
      }}
    >
      <summary>
        <CodeXml />
        {msg('Why did this happen?')}
        <span>{msg('SQL & event log')}</span>
        <ChevronDown />
      </summary>
      <div className="inspect-body">
        {!step ? (
          <p>{msg('Play a turn to inspect the query and the values each buyer saw.')}</p>
        ) : (
          <>
            <div className="between">
              <h3>
                {msg('Turn')} {step}{' '}
                {hindiEnabled() ? (
                  '· खरीदार ' + hindiRequest(current.requested)
                ) : (
                  <>
                    · Buyer {current.requested[0]} requests{' '}
                    {current.requested[1] === 'check' ? 'a stock check' : 'checkout'}
                  </>
                )}
              </h3>
              {current.buyers[current.requested[0]].waitingFor && <LockKeyhole />}
            </div>
            {current.events.map((event, index) => {
              const info = explainEvent(event, mode, current.buyers)
              return (
                <section className="insight" key={index}>
                  <div className="flex">
                    <Buyer id={event[0]} />
                    <strong>{effect(event)}</strong>
                  </div>
                  {info.sql && (
                    <pre>
                      <code>{info.sql}</code>
                    </pre>
                  )}
                  <p>
                    <b>{msg('Database')}</b> {info.db}
                  </p>
                  <p>
                    <b>{msg('Application')}</b> {info.app}
                  </p>
                </section>
              )
            })}
            <h3 className="flex">
              <FileText />
              {msg('Event log')}
            </h3>
            <ol className="event-log">
              {run.frames.slice(0, step).map((f, i) => (
                <li key={i}>
                  <div>
                    <button className="link" onClick={() => act('seek', { step: i + 1 })}>
                      {msg('Turn')} {i + 1} · {f.requested[0]}{' '}
                      {msg(f.requested[1] === 'check' ? 'checks' : 'finishes')}
                      <ChevronsRight />
                    </button>
                  </div>
                  {f.events.map((e) => (
                    <p key={e[1]}>{describe(e)}</p>
                  ))}
                </li>
              ))}
            </ol>
            <p className="quiet">
              {msg(
                'Each finish groups the stock write, any booking and the commit. A blocked request can complete on a later turn.',
              )}
            </p>
          </>
        )}
      </div>
    </details>
  )
}
