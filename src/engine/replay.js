import { MODES, ORDERS } from './orders.js'
import { getRun, hasFields, validateRun } from './recording.js'
import { firstDifference, validStep } from './selectors.js'

const PATH = '/lab/last-ticket/v1'
export const DEFAULT_STATE = Object.freeze({ order: 'AABB', mode: 'plain', step: 0 })

function invalidLink(error) {
  return { ...DEFAULT_STATE, error }
}

export function parseReplay(input) {
  let url
  try {
    url = new URL(input, 'https://taalmel.local/')
  } catch {
    return invalidLink('This replay link is unreadable. The lesson has been reset.')
  }
  const local = url.protocol === 'file:' && url.pathname.endsWith('.html')
  if (
    !local &&
    (!['https:', 'http:'].includes(url.protocol) ||
      !['/', '/index.html', PATH, PATH + '/', PATH + '/index.html'].includes(url.pathname))
  ) {
    return invalidLink('This lesson or version is unavailable. Open The last ticket, version 1.')
  }

  const fields = new Set()
  for (const key of url.searchParams.keys()) {
    if (!Object.hasOwn(DEFAULT_STATE, key) || fields.has(key)) {
      return invalidLink('Unknown or repeated replay option. The lesson has been reset.')
    }
    fields.add(key)
  }
  const order = url.searchParams.get('order') ?? DEFAULT_STATE.order
  const mode = url.searchParams.get('mode') ?? DEFAULT_STATE.mode
  const turn = url.searchParams.get('step') ?? String(DEFAULT_STATE.step)
  if (!ORDERS.includes(order) || !MODES.includes(mode) || !/^[0-4]$/u.test(turn)) {
    return invalidLink('Invalid order, strategy or turn. The lesson has been reset.')
  }
  return { order, mode, step: Number(turn), error: null }
}

function checkState({ order, mode, step }) {
  if (!ORDERS.includes(order) || !MODES.includes(mode) || !validStep(step)) {
    throw new RangeError('Unknown order, strategy or turn.')
  }
}

export function replayPath({ order, mode, step }) {
  checkState({ order, mode, step })
  return PATH + '?' + new URLSearchParams({ order, mode, step })
}

export function exportName({ order, mode, step }) {
  checkState({ order, mode, step })
  return ['taalmel-last-ticket-v1', order, mode, 'step' + step].join('-') + '.json'
}

// Export the complete run and an independent cursor. No predictions, profile
// information, host details or other browsing state belong in the export.
const metadata = ['case', 'postgres', 'isolation', 'repetitions']

export function exportReplay(db, state) {
  checkState(state)
  return {
    exportVersion: 1,
    ...Object.fromEntries(metadata.map((field) => [field, db[field]])),
    step: state.step,
    run: structuredClone(getRun(db, state.mode, state.order)),
  }
}

export function importReplay(db, payload) {
  if (
    !hasFields(payload, ['exportVersion', ...metadata, 'step', 'run']) ||
    payload.exportVersion !== 1 ||
    metadata.some((field) => payload[field] !== db[field]) ||
    !validStep(payload.step)
  ) {
    throw new Error('This replay does not match the loaded recording.')
  }
  const run = payload.run
  validateRun(run)
  const stored = getRun(db, run.strategy, run.order)
  if (firstDifference(stored, run) !== null || stored.conserved !== run.conserved) {
    throw new Error('The events differ from the loaded recording.')
  }
  return { order: run.order, mode: run.strategy, step: payload.step }
}
