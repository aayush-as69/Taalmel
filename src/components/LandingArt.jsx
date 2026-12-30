import { msg } from '../locale.js'
import { CircleCheck } from 'lucide-react'
import { Buyer, TicketArt } from './Art.jsx'

// Receipts are separate from the artwork so a change of order can switch the
// winner or remove an extra booking without swapping in a different screenshot.
function Receipt({ id }) {
  return (
    <span className="receipt-slip">
      <span className="receipt-paper">
        <strong>
          {msg('Buyer')} <Buyer id={id} />
        </strong>
        <span>
          <CircleCheck /> {msg('Confirmed')}
        </span>
        <i />
      </span>
    </span>
  )
}

function Flourish() {
  return (
    <svg className="flight" viewBox="0 0 600 450" fill="none">
      <path
        d="M112 120C245 -19 332 116 397 144S671 141 554 304"
        stroke="#ff7329"
        strokeWidth="2"
        strokeDasharray="7 8"
      />
      <path
        d="M94 218C-80 279 77 464 423 333"
        stroke="var(--accent)"
        strokeWidth="2"
        strokeDasharray="7 8"
      />
      <path d="M317 36Q320 50 333 52Q320 55 317 68Q315 55 301 52Q315 50 317 36Z" fill="var(--accent)" />
      <path
        d="M286 376Q289 389 301 391Q289 394 286 407Q283 394 271 391Q283 389 286 376Z"
        fill="#ff752f"
      />
      <path d="M57 306Q59 314 67 316Q59 318 57 326Q55 318 47 316Q55 314 57 306Z" fill="var(--accent)" />
    </svg>
  )
}

export function HeroArt() {
  return (
    <div
      className="hero-art dot-field"
      role="img"
      aria-label={msg('One ticket for seat 01 with two confirmed receipts, one for each buyer.')}
    >
      <Flourish />
      <div className="ticket-print" />
    </div>
  )
}

export function ResultArt({ mode, confirmed }) {
  return (
    <div aria-hidden="true" className={'result-art dot-field art-' + mode}>
      {mode === 'demo' ? <TicketArt closeup /> : mode !== 'plain' && <span className="security-icon" />}
      <div className={'result-slips count-' + confirmed.length}>
        {confirmed.map((id) => (
          <Receipt key={id} id={id} />
        ))}
      </div>
    </div>
  )
}
