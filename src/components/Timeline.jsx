import { hindiEnabled, msg } from '../locale.js'
import {
  BookOpen,
  LockKeyhole,
  ShieldCheck,
  Check,
  Clock3,
  Eye,
  CreditCard,
  Ban,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  ChevronsRight,
  RotateCcw,
  RotateCw,
  Hourglass,
} from 'lucide-react'
import { MODES, selectFrame } from '../engine/index.js'
import { buyers, describe, effect, strategies, hindiRequest } from '../lessons/ticket.js'

const icons = { plain: BookOpen, lock: LockKeyhole, guard: ShieldCheck }
const statusIcon = {
  read: Eye,
  booked: Check,
  wait: Hourglass,
  queued: Clock3,
  resumed: Eye,
  sold_out: Ban,
  guard_miss: Ban,
}

function Lane({ id, frame, shown }) {
  const [who, action] = frame.requested
  const Icon = action === 'check' ? Eye : CreditCard
  const events = shown ? frame.events.filter((e) => e[0] === id) : []
  return (
    <td className={'lane ' + id}>
      {who === id && (
        <span className="sr">
          {hindiEnabled() ? hindiRequest(frame.requested) : `${id} requests ${action}.`}{' '}
        </span>
      )}
      {!shown && who === id ? (
        <span className="pending">
          <Icon />
          {action === 'check' ? msg('Check stock') : msg('Finish checkout')}
        </span>
      ) : null}
      {events.length > 0 && (
        <div className="events">
          {events.map((event) => {
            const Result = statusIcon[event[1]]
            return (
              <span key={event[1]} className={'event ' + event[1]}>
                <Result />
                <span>{effect(event)}</span>
              </span>
            )
          })}
        </div>
      )}
    </td>
  )
}

function Transport({ state, act }) {
  const { playing, step, branch } = state
  const Icon = playing ? Pause : step === 4 ? RotateCw : Play
  const label = playing ? 'Pause' : step === 4 ? 'Replay' : branch ? msg('Play changed order') : 'Play'
  function seek(to) {
    act('seek', { step: to })
  }
  return (
    <div className="transport">
      <button className="btn primary play" aria-label={msg(label)} onClick={() => act('toggle')}>
        <Icon fill={step === 4 ? 'none' : 'currentColor'} />
        <span>
          {branch && !playing ? (
            <>
              <span className="long">{msg('Play changed order')}</span>
              <span className="short">{msg('Play')}</span>
            </>
          ) : (
            msg(label)
          )}
        </span>
      </button>
      <button
        className="icon subtle"
        aria-label={msg('Back')}
        title={msg('Back one turn')}
        aria-disabled={step === 0}
        onClick={() => {
          if (step) seek(step - 1)
        }}
      >
        <SkipBack />
      </button>
      <button
        className="icon subtle"
        aria-label={msg('Next')}
        title={msg('Next turn')}
        aria-disabled={step === 4}
        onClick={() => {
          if (step < 4) seek(step + 1)
        }}
      >
        <SkipForward />
      </button>
      <button
        className="icon subtle"
        aria-label={msg('Run to end')}
        title={msg('Run to end')}
        aria-disabled={step === 4}
        onClick={() => {
          if (step < 4) seek(4)
        }}
      >
        <ChevronsRight />
      </button>
      <span className="counter">
        <span>{msg('Turn')} </span>
        {step} / 4
      </span>
      <button
        className="btn subtle reset"
        aria-label={msg('Start over')}
        title={msg('Start over')}
        onClick={() => act('reset')}
      >
        <RotateCcw />
        <span>{msg('Start over')}</span>
      </button>
    </div>
  )
}

export function Timeline({ run, state, act, difference }) {
  const { mode, step } = state
  const current = selectFrame(run, step)
  return (
    <section className="timeline" aria-labelledby="timeline-title">
      <div className="between timeline-top">
        <h2 id="timeline-title">{msg('Timeline')}</h2>
        <div className="modes" role="group" aria-label={msg('Checkout strategy')}>
          {MODES.map((name) => {
            const Icon = icons[name]
            return (
              <button
                key={name}
                aria-pressed={name === mode}
                onClick={() => act('mode', { mode: name })}
              >
                <Icon />
                {strategies[name]}
              </button>
            )
          })}
        </div>
      </div>
      <table className="trace">
        <caption className="sr">
          {hindiEnabled()
            ? `क्रम ${state.order} · खरीदारों ने क्या माँगा, असल में क्या हुआ और हर कमिट के बाद कितने टिकट बचे`
            : `Buyer requests, actual events and committed inventory for ${state.order}`}
        </caption>
        <thead>
          <tr>
            <th scope="col">{msg('Turn')}</th>
            {buyers.map((id) => (
              <th scope="col" key={id}>
                <span className={'lane-title ' + id}>
                  <i />
                  {msg('Buyer')} {id}
                </span>
              </th>
            ))}
            <th scope="col">{msg('Left')}</th>
            <th scope="col">{msg('Booked')}</th>
          </tr>
        </thead>
        <tbody>
          {run.frames.map((frame, i) => {
            const shown = i < step
            return (
              <tr
                className={
                  (step === i + 1 ? 'now ' : '') +
                  (shown ? 'past ' : '') +
                  (difference === i + 1 ? 'different' : '')
                }
                key={i}
              >
                <th scope="row">
                  <button
                    className="turn"
                    title={
                      hindiEnabled()
                        ? `चरण ${i + 1} ${shown ? 'देखें' : 'पर जाएँ'}`
                        : shown
                          ? 'Inspect turn ' + (i + 1)
                          : 'Advance to turn ' + (i + 1)
                    }
                    aria-current={step === i + 1 ? 'step' : undefined}
                    onClick={() => act('seek', { step: i + 1 })}
                  >
                    <b className="sr">{hindiEnabled() ? 'चरण' : 'Go to turn'}</b> <span>{i + 1}</span>{' '}
                    {hindiEnabled() && <b className="sr">पर जाएँ </b>}
                    {shown && (
                      <small className={frame.requested[0]}>
                        {frame.requested[0]} {msg(frame.requested[1])}
                      </small>
                    )}
                  </button>
                </th>
                {buyers.map((id) => (
                  <Lane key={id} id={id} frame={frame} shown={shown} />
                ))}
                <td>{shown ? frame.remaining : '–'}</td>
                <td className={shown && frame.confirmed.length > 1 ? 'bad-number' : ''}>
                  {shown ? frame.confirmed.length : '–'}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <Transport state={state} act={act} />
      <div className="sr" role="status" aria-live="polite" aria-atomic="true">
        {strategies[mode]} {state.order}
        {hindiEnabled() ? `। कुल 4 में से चरण ${step}।` : `. Turn ${step} of 4.`}{' '}
        {current.events.map(describe).join(' ')}{' '}
        {hindiEnabled()
          ? `बचे हुए टिकटों की संख्या ${current.remaining}। पक्की बुकिंग की संख्या ${current.confirmed.length}।`
          : `${current.remaining} left. ${current.confirmed.length} booked.`}
      </div>
    </section>
  )
}
