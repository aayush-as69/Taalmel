const initialFrame = Object.freeze({
  remaining: 1,
  confirmed: Object.freeze([]),
  requested: null,
  events: Object.freeze([]),
})

export function isConserved({ remaining, confirmed }) {
  return remaining >= 0 && remaining + confirmed.length === initialFrame.remaining
}

export function validStep(step) {
  return Number.isInteger(step) && step >= 0 && step <= 4
}

function newBuyer() {
  return { seen: null, waitingFor: null, queued: false, status: 'idle' }
}

// Always project the visible prefix from scratch. Undo, strategy changes and
// branching cannot leak a stale receipt or a wait from a later turn.
export function selectFrame(run, step) {
  if (!validStep(step)) throw new RangeError('Choose a turn from 0 to 4.')
  const snapshot = step === 0 ? initialFrame : run.frames[step - 1]
  const buyers = { A: newBuyer(), B: newBuyer() }
  for (const frame of run.frames.slice(0, step)) {
    for (const [id, kind, value] of frame.events) {
      const buyer = buyers[id]
      buyer.status = kind
      if (kind === 'wait') buyer.waitingFor = value
      if (kind === 'queued') buyer.queued = true
      if (kind === 'read' || kind === 'resumed') {
        buyer.seen = value
        buyer.waitingFor = null
        buyer.queued = false
      }
    }
  }
  return { ...snapshot, buyers, conserved: isConserved(snapshot) }
}

export function sameObservation(a, b) {
  return (
    a.remaining === b.remaining &&
    JSON.stringify(a.confirmed) === JSON.stringify(b.confirmed) &&
    JSON.stringify(a.events) === JSON.stringify(b.events)
  )
}

// SQL can differ even if the database produced the same events.
export function firstDifference(left, right, step = 4) {
  if (!validStep(step)) throw new RangeError('Choose a turn from 0 to 4.')
  for (let i = 0; i < step; i++) {
    if (!sameObservation(left.frames[i], right.frames[i])) return i + 1
  }
  return null
}
