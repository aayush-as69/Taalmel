import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import {
  getRun,
  parseRecording,
  validateRecording,
  selectFrame,
  firstDifference,
  isConserved,
  commonPrefix,
  MODES,
  ORDERS,
} from '../../src/engine/index.js'

const source = readFileSync(new URL('../../public/traces/last-ticket-v1.json', import.meta.url), 'utf8')
const db = parseRecording(source)

// Independent oracle from the checkout specification. "BA" here is the order
// in which buyers received tickets, even though the snapshots sort their IDs.
const commits = {
  AABB: { plain: 'A', lock: 'A', guard: 'A' },
  ABAB: { plain: 'AB', lock: 'A', guard: 'A' },
  ABBA: { plain: 'BA', lock: 'A', guard: 'B' },
  BAAB: { plain: 'AB', lock: 'B', guard: 'A' },
  BABA: { plain: 'BA', lock: 'B', guard: 'B' },
  BBAA: { plain: 'B', lock: 'B', guard: 'B' },
}

test('validate and index every order and strategy, independent of source ordering', () => {
  const shuffled = JSON.parse(source)
  shuffled.runs.reverse()
  const reversed = validateRecording(shuffled)
  assert.deepEqual(ORDERS, Object.keys(commits))
  assert.deepEqual(MODES, ['plain', 'lock', 'guard'])
  assert.equal(db.runs.length, 18)
  assert.equal(db.runs.flatMap((r) => r.frames).length, 72)
  for (const run of db.runs) assert.deepEqual(getRun(reversed, run.strategy, run.order), run)
  assert.throws(() => getRun(db, 'guard', 'AXBY'), /Missing recording/)
  assert.throws(() => getRun(db, 'other', 'ABBA'), /Missing recording/)
})

for (const [order, outcomes] of Object.entries(commits)) {
  for (const [mode, expected] of Object.entries(outcomes)) {
    test(mode + ' ' + order + ' exposes five reversible cursor states', () => {
      const run = getRun(db, mode, order)
      const turns = []
      const receipts = []
      for (let step = 0; step <= 4; step++) {
        const frame = selectFrame(run, step)
        turns.push(frame)
        if (step === 0) {
          assert.equal(frame.requested, null)
          assert.deepEqual(frame.events, [])
        } else {
          const actor = order[step - 1]
          const action = order.indexOf(actor) === step - 1 ? 'check' : 'finish'
          assert.deepEqual(frame.requested, [actor, action])
          for (const [buyer, event] of frame.events) {
            if (event === 'booked') receipts.push(buyer)
          }
        }
        assert.deepEqual(frame.confirmed, [...receipts].sort())
        assert.equal(frame.remaining, receipts.length ? 0 : 1)
        assert.equal(frame.conserved, receipts.length < 2)
        for (const buyer of ['A', 'B']) {
          const own = run.frames
            .slice(0, step)
            .flatMap((f) => f.events)
            .filter(([who]) => buyer === who)
          const read = own.find((e) => e[1] === 'read' || e[1] === 'resumed')
          const last = own.at(-1)?.[1] ?? 'idle'
          const waiting = last === 'wait' || last === 'queued'
          assert.deepEqual(frame.buyers[buyer], {
            status: last,
            seen: read?.[2] ?? null,
            waitingFor: waiting ? (buyer === 'A' ? 'B' : 'A') : null,
            queued: last === 'queued',
          })
        }
      }
      assert.equal(receipts.join(''), expected)
      assert.equal(run.conserved, expected.length === 1)
      for (let step = 4; step >= 0; step--) assert.deepEqual(selectFrame(run, step), turns[step])
    })
  }
}

test('ABBA queue drains in order after the lock holder commits', () => {
  const run = getRun(db, 'lock', 'ABBA')
  assert.deepEqual(selectFrame(run, 2).events, [['B', 'wait', 'A']])
  assert.equal(selectFrame(run, 3).buyers.B.seen, null)
  assert.deepEqual(selectFrame(run, 3).events, [['B', 'queued']])
  assert.deepEqual(selectFrame(run, 4).events, [
    ['A', 'booked'],
    ['B', 'resumed', 0],
    ['B', 'sold_out'],
  ])
  assert.deepEqual(selectFrame(run, 4).confirmed, ['A'])
  assert.deepEqual(selectFrame(getRun(db, 'guard', 'ABBA'), 3).confirmed, ['B'])
})

test('every identical order prefix within the same mode has the same observed history', () => {
  const observed = new Map()
  for (const run of db.runs) {
    for (let i = 1; i <= 4; i++) {
      const key = run.strategy + run.order.slice(0, i)
      const prefix = run.frames.slice(0, i)
      if (observed.has(key)) assert.deepEqual(observed.get(key), prefix)
      observed.set(key, prefix)
    }
  }
  assert.equal(observed.size, 54)
})

test('branching from a prior checkout discards receipts that have no shared history', () => {
  const from = getRun(db, 'plain', 'AABB')
  const to = getRun(db, 'plain', 'ABAB')
  const shared = commonPrefix(from.order, to.order)
  assert.equal(shared, 1)
  assert.deepEqual(selectFrame(from, 4).confirmed, ['A'])
  assert.deepEqual(selectFrame(to, shared), selectFrame(from, shared))
  assert.deepEqual(selectFrame(to, shared).confirmed, [])
})

test('comparison uses events and committed state, bounded by the visible prefix', () => {
  for (const order of ORDERS) {
    const plain = getRun(db, 'plain', order)
    const lock = getRun(db, 'lock', order)
    const guard = getRun(db, 'guard', order)
    const serial = order[0] === order[1]
    for (let step = 0; step <= 4; step++) {
      assert.equal(firstDifference(plain, lock, step), serial || step < 2 ? null : 2)
      assert.equal(firstDifference(plain, guard, step), serial || step < 4 ? null : 4)
    }
    assert.equal(firstDifference(plain, plain), null)
    const changed = structuredClone(plain)
    changed.frames[2].remaining = 20
    assert.equal(firstDifference(plain, changed), 3)
  }
})

test('selectors recompute conservation and reject invalid cursors', () => {
  const run = structuredClone(getRun(db, 'plain', 'ABAB'))
  run.conserved = true
  assert.equal(selectFrame(run, 4).conserved, false)
  assert.equal(isConserved({ remaining: -1, confirmed: ['A', 'B'] }), false)
  for (const step of [-1, 1.5, 5, '1', null, NaN]) {
    assert.throws(() => selectFrame(run, step), RangeError)
    assert.throws(() => firstDifference(run, run, step), RangeError)
  }
})

test('cached frames resist accidental mutation in both input and output', () => {
  const raw = JSON.parse(source)
  const saved = validateRecording(raw)
  const run = getRun(saved, 'plain', 'AABB')
  raw.runs[0].frames[1].confirmed[0] = 'B'
  assert.throws(() => run.frames[1].confirmed.push('B'), TypeError)
  assert.throws(() => {
    run.frames[1].events[0][0] = 'B'
  }, TypeError)
  const state = selectFrame(run, 2)
  state.buyers.B.seen = 99
  assert.equal(selectFrame(run, 2).buyers.B.seen, null)
  assert.deepEqual(run.frames[1].confirmed, ['A'])
})

test('syntax and duplicate object keys fail before rendering', () => {
  assert.throws(() => parseRecording('<!doctype html>'), /valid JSON/)
  assert.throws(() => parseRecording(source.slice(0, -2)), /valid JSON/)
  assert.throws(() => parseRecording(source.replace('"case"', '"case":"bad", "case"')), /Duplicate JSON/)
  assert.throws(
    () => parseRecording(source.replace('"events"', '"ev\\u0065nts": [], "events"')),
    /Duplicate JSON/,
  )
  assert.equal(parseRecording(source.replace('"case"', '"c\\u0061se"')).case, 'last-ticket-v1')
})

test('unknown versions, wrong metadata and incomplete or duplicate combinations fail', () => {
  const raw = JSON.parse(source)
  assert.equal(validateRecording({ ...raw, postgres: '16.12' }).postgres, '16.12')
  for (const change of [
    { case: 'last-ticket-v2' },
    { postgres: 16.2 },
    { postgres: '17.0' },
    { isolation: 'Read Uncommitted' },
    { repetitions: '3' },
    { repetitions: 2 },
    { secret: true },
    { runs: raw.runs.slice(1) },
    { runs: [raw.runs[1], ...raw.runs.slice(1)] },
  ])
    assert.throws(() => validateRecording({ ...raw, ...change }), /Invalid recording/)
})

test('invalid actor, event, observer, receipt and final state data are rejected', () => {
  for (const change of [
    (run) => {
      run.order = 'AAAB'
    },
    (run) => {
      run.strategy = 'optimistic'
    },
    (run) => {
      run.frames.pop()
    },
    (run) => {
      run.frames[0].requested = ['B', 'check']
    },
    (run) => {
      run.frames[0].events = [['A', 'read', true]]
    },
    (run) => {
      run.frames[1].events = [['B', 'wait', 'B']]
    },
    (run) => {
      run.frames[1].events = [['B', 'read', 1]]
    },
    (run) => {
      run.frames[1].remaining = false
    },
    (run) => {
      run.frames[2].requested = ['B', 'check']
    },
    (run) => {
      run.frames[2].events = [['B', 'booked']]
    },
    (run) => {
      run.frames[2].events = [['B', 'queued', 1]]
    },
    (run) => {
      run.frames[3].events.reverse()
    },
    (run) => {
      run.frames[3].events[1][2] = 1
    },
    (run) => {
      run.frames[3].events[2] = ['B', 'guard_miss']
    },
    (run) => {
      run.frames[3].confirmed = ['B']
    },
    (run) => {
      run.conserved = 1
    },
    (run) => {
      run.conserved = false
    },
  ]) {
    const raw = JSON.parse(source)
    change(raw.runs.find((run) => run.strategy === 'lock' && run.order === 'ABBA'))
    assert.throws(() => validateRecording(raw), /Invalid recording/)
  }
})

test('every frame requires its recorded event and its committed snapshot', () => {
  const raw = JSON.parse(source)
  for (const run of raw.runs) {
    for (const frame of run.frames) {
      const original = frame.events[0][1]
      frame.events[0][1] = 'unknown'
      assert.throws(() => validateRecording(raw), /Invalid recording/)
      frame.events[0][1] = original
      frame.confirmed.push('A')
      assert.throws(() => validateRecording(raw), /Invalid recording/)
      frame.confirmed.pop()
    }
  }
})
