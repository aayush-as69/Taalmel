import { MODES, ORDERS } from './orders.js'
import { isConserved, sameObservation, selectFrame } from './selectors.js'

function check(valid, message) {
  if (!valid) throw new Error('Invalid recording. ' + message)
}

export function hasFields(value, keys) {
  return (
    value !== null &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    Object.keys(value).length === keys.length &&
    keys.every((key) => Object.hasOwn(value, key))
  )
}

function tupleMatches(value, ...items) {
  return (
    Array.isArray(value) && value.length === items.length && items.every((item, i) => value[i] === item)
  )
}

// The current observer snapshot and the buyer's cached stock are distinct.
// A stale positive read can explain a second successful plain checkout. Reject
// inconsistent evidence, but keep the resulting oversale visible to the player.
function validDecision(event, actor, seen, remaining, mode) {
  if (seen === 0) return tupleMatches(event, actor, 'sold_out')
  if (seen !== 1) return false
  if (mode === 'guard' && remaining === 0) return tupleMatches(event, actor, 'guard_miss')
  return tupleMatches(event, actor, 'booked')
}

function validateTurn(run, i) {
  const { strategy, order } = run
  const frame = run.frames[i]
  const label = strategy + ' ' + order + ' turn ' + (i + 1) + '. '
  check(hasFields(frame, ['requested', 'events', 'remaining', 'confirmed']), label + 'Wrong fields.')
  const { requested, events, remaining, confirmed } = frame
  const actor = order[i]
  const other = actor === 'A' ? 'B' : 'A'
  const isCheck = order.indexOf(actor) === i
  check(tupleMatches(requested, actor, isCheck ? 'check' : 'finish'), label + 'Wrong request.')
  check(Array.isArray(events) && events.length > 0, label + 'Missing events.')
  const [first, resumed, deferred] = events
  const prev = selectFrame(run, i)
  const buyer = prev.buyers[actor]
  const peer = prev.buyers[other]

  if (isCheck) {
    const blocked = strategy === 'lock' && peer.status === 'read'
    check(
      events.length === 1 &&
        (blocked
          ? tupleMatches(first, actor, 'wait', other)
          : tupleMatches(first, actor, 'read', prev.remaining)),
      label + 'Invalid read or lock wait.',
    )
  } else if (buyer.waitingFor) {
    check(events.length === 1 && tupleMatches(first, actor, 'queued'), label + 'Expected queued intent.')
  } else {
    check(
      validDecision(first, actor, buyer.seen, prev.remaining, strategy),
      label + 'Invalid checkout result.',
    )
    if (peer.waitingFor === actor) {
      // A commit releases a pending read in the same turn. A queued finish
      // also drains here, after the read has actually returned.
      check(
        events.length === (peer.queued ? 3 : 2) &&
          tupleMatches(resumed, other, 'resumed', remaining) &&
          (!peer.queued || validDecision(deferred, other, remaining, remaining, strategy)),
        label + 'Invalid wait release.',
      )
    } else {
      check(events.length === 1, label + 'Unexpected follow-up event.')
    }
  }

  const receipts = [...prev.confirmed]
  for (const [who, kind] of events) {
    if (kind === 'booked') receipts.push(who)
  }
  check(tupleMatches(confirmed, ...receipts.sort()), label + 'Receipts disagree with commitments.')
  check(remaining === (receipts.length ? 0 : 1), label + 'Unexpected remaining stock.')
}

export function validateRun(run) {
  check(hasFields(run, ['strategy', 'order', 'frames', 'conserved']), 'Invalid run fields.')
  check(MODES.includes(run.strategy) && ORDERS.includes(run.order), 'Unknown strategy or order.')
  check(Array.isArray(run.frames) && run.frames.length === run.order.length, 'Expected four turns.')
  for (let i = 0; i < run.frames.length; i++) validateTurn(run, i)
  check(run.conserved === isConserved(run.frames.at(-1)), 'Incorrect final conservation flag.')
}

function freezeTree(value) {
  if (value !== null && typeof value === 'object') {
    for (const child of Object.values(value)) freezeTree(child)
    Object.freeze(value)
  }
  return value
}

export function validateRecording(raw) {
  check(hasFields(raw, ['case', 'postgres', 'isolation', 'repetitions', 'runs']), 'Invalid fields.')
  check(raw.case === 'last-ticket-v1', 'Unsupported case or version.')
  check(
    typeof raw.postgres === 'string' && /^16[.][0-9]+$/u.test(raw.postgres),
    'Expected PostgreSQL 16.x.',
  )
  check(raw.isolation === 'Read Committed', 'Wrong isolation level.')
  check(raw.repetitions === 3, 'Expected three repetitions.')
  check(Array.isArray(raw.runs) && raw.runs.length === ORDERS.length * MODES.length, 'Expected 18 runs.')

  // Cache only validated, immutable runs. Changing a caller's input object
  // later must not alter a shared result or silently change a hint.
  const db = structuredClone(raw)
  const prefixes = new Map()
  const index = Object.create(null)
  for (const run of db.runs) {
    validateRun(run)
    const key = run.strategy + '/' + run.order
    check(!index[key], 'Duplicate run.')
    index[key] = run
    run.frames.forEach((frame, i) => {
      const prefix = run.strategy + '/' + run.order.slice(0, i + 1)
      const prior = prefixes.get(prefix)
      check(!prior || sameObservation(prior, frame), 'Shared prefixes disagree.')
      prefixes.set(prefix, frame)
    })
  }
  Object.defineProperty(db, 'index', { value: Object.freeze(index) })
  return freezeTree(db)
}

export function getRun(db, mode, order) {
  const run = db?.index?.[mode + '/' + order]
  if (!run || run.strategy !== mode || run.order !== order) {
    throw new Error('Missing recording for this strategy and order.')
  }
  return run
}

// JSON.parse keeps only the last occurrence of a key. Once syntax has been
// validated, scan whole JSON strings and braces, ignoring braces inside text.
// Decode keys before comparing, including escaped forms of the same spelling.
export function parseRecording(text) {
  let raw
  try {
    raw = JSON.parse(text)
  } catch {
    throw new Error('The recording is not valid JSON.')
  }
  const objects = []
  for (const [token] of text.matchAll(/[{}]|"(?:[^"\\]|\\.)*"\s*:?/gu)) {
    if (token === '{') objects.push(new Set())
    else if (token === '}') objects.pop()
    else if (token.endsWith(':')) {
      const key = JSON.parse(token.slice(0, -1))
      const fields = objects.at(-1)
      check(!fields.has(key), 'Duplicate JSON field.')
      fields.add(key)
    }
  }
  return validateRecording(raw)
}
