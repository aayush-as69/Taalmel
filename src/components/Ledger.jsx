import { hindiEnabled, msg } from '../locale.js'
import {
  Lightbulb,
  Ticket,
  CheckCircle2,
  AlertTriangle,
  ReceiptText,
  LockKeyhole,
  Clock3,
  CircleCheck,
} from 'lucide-react'
import { buyers, outcome } from '../lessons/ticket.js'
import { swapOrder } from '../engine/index.js'
import { Buyer } from './Art.jsx'

export function Prediction({ state, act, frame }) {
  const { prediction, step } = state
  const { title, detail } = outcome(state, frame)
  const complete = step === 4
  function actThenFocus(type, props) {
    act(type, props)
    document.querySelector('.play')?.focus({ preventScroll: true })
  }
  function continueLesson() {
    if (state.mode !== 'plain') act('mode', { mode: 'plain' })
    else if (frame.conserved) actThenFocus('order', { order: swapOrder(state.order, 1) })
    else act('mode', { mode: 'lock' })
  }
  const correct = prediction === frame.confirmed.length
  const Icon =
    step === 0 ? Lightbulb : !complete ? Clock3 : frame.conserved ? CheckCircle2 : AlertTriangle
  return (
    <section
      className={'panel prediction ' + (complete ? (frame.conserved ? 'good' : 'bad') : '')}
      aria-label={msg('Prediction and result')}
    >
      <div className="eyebrow">
        <Icon />
        {msg(!step ? 'Your prediction' : complete ? 'Result' : 'In progress')}
      </div>
      {!step ? (
        <>
          <h2>{msg('How many bookings will go through?')}</h2>
          <div className="choices">
            {['One', 'Two'].map((label, i) => (
              <button
                key={msg(label)}
                aria-pressed={prediction === i + 1}
                className="btn"
                onClick={() => act('predict', { value: i + 1 })}
              >
                {msg(label)}
              </button>
            ))}
          </div>
          <button className="skip" onClick={() => actThenFocus('toggle')}>
            {state.playing
              ? msg('Pause')
              : prediction
                ? msg('Play my prediction')
                : msg('Play without guessing')}
          </button>
        </>
      ) : (
        <>
          <h2>{complete ? msg(title) : msg('Turn ') + step + msg(' of 4')}</h2>
          <p>{msg(detail)}</p>
          {complete && prediction !== null && (
            <p className="answer">
              {correct
                ? msg('Correct.')
                : hindiEnabled()
                  ? `आपका अनुमान था कि ${prediction === 1 ? 'एक बुकिंग होगी' : 'दो बुकिंग होंगी'}।`
                  : `You predicted ${prediction}.`}{' '}
              {hindiEnabled()
                ? frame.confirmed.length === 1
                  ? '1 बुकिंग पक्की हुई।'
                  : '2 बुकिंग पक्की हुईं।'
                : `${frame.confirmed.length} ${frame.confirmed.length === 1 ? 'booking' : 'bookings'} went through.`}
            </p>
          )}
          {complete && (
            <button className="link" onClick={continueLesson}>
              {state.mode !== 'plain'
                ? msg('Compare with plain read')
                : frame.conserved
                  ? msg('Swap steps 2 and 3')
                  : msg('Try a row lock')}
            </button>
          )}
        </>
      )}
    </section>
  )
}

export function Ledger({ frame }) {
  return (
    <section className="panel ledger" aria-labelledby="ledger-title">
      <h2 id="ledger-title">
        <Ticket />
        {msg('Ticket ledger')}
      </h2>
      <div className="stats">
        <div>
          <span>{msg('Tickets left')}</span>
          <strong data-testid="stock">{frame.remaining}</strong>
        </div>
        <div>
          <span>{msg('Booked')}</span>
          <strong data-testid="bookings" className={!frame.conserved ? 'bad-number' : ''}>
            {frame.confirmed.length}
          </strong>
        </div>
      </div>
      <div className="readings">
        {buyers.map((id) => {
          const buyer = frame.buyers[id]
          return (
            <div className="between" key={id}>
              <span className="flex">
                <Buyer id={id} /> {msg('Buyer')} {id}
              </span>
              <span>
                {buyer.waitingFor ? (
                  <>
                    <LockKeyhole />{' '}
                    {buyer.queued
                      ? msg('Queued')
                      : hindiEnabled()
                        ? `${buyer.waitingFor} का इंतज़ार है`
                        : 'Waiting for ' + buyer.waitingFor}
                  </>
                ) : buyer.seen == null ? (
                  msg('No read yet')
                ) : (
                  msg('Last read ') + buyer.seen
                )}
              </span>
            </div>
          )
        })}
      </div>
      <div className="receipts">
        {!frame.confirmed.length ? (
          <div className="empty">
            <ReceiptText />
            {msg('No receipts yet')}
          </div>
        ) : (
          frame.confirmed.map((id) => (
            <div key={id} className={'stub ' + id} data-testid="receipt">
              <CircleCheck /> {msg('Buyer')} {id}
              <span>{msg('Confirmed')}</span>
              <i />
            </div>
          ))
        )}
      </div>
    </section>
  )
}
