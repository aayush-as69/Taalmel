import assert from 'node:assert/strict'
import test from 'node:test'
import { initialState, reducer } from '../../src/app/player.js'
import { commonPrefix, DEFAULT_STATE, ORDERS, parseReplay } from '../../src/engine/index.js'

function visit(options = {}) {
  return initialState({ ...DEFAULT_STATE, ...options })
}

const play = (state) => reducer(state, { type: 'toggle' })
const tick = (state) => reducer(state, { type: 'tick', generation: state.generation })

test('first visit is paused and predictions are optional, private and reversible', () => {
  const first = visit()
  assert.equal(first.step, 0)
  assert.equal(first.playing, false)
  assert.equal(first.attempted, false)
  assert.equal(first.prediction, null)
  const picked = reducer(first, { type: 'predict', value: 2 })
  assert.equal(picked.prediction, 2)
  assert.equal(picked.history, 'none')
  const cleared = reducer(picked, { type: 'predict', value: 2 })
  assert.equal(cleared.prediction, null)
  assert.equal(play(cleared).playing, true)
})

test('a four-turn playback stops at completion and replays from a clean cursor', () => {
  let state = play(reducer(visit(), { type: 'predict', value: 1 }))
  for (let step = 1; step <= 4; step++) {
    state = tick(state)
    assert.equal(state.step, step)
    assert.equal(state.prediction, 1)
    assert.equal(state.playing, step < 4)
    assert.equal(state.attempted, step === 4)
    assert.equal(state.history, 'replace')
  }
  assert.equal(tick(state), state)
  const again = play(state)
  assert.equal(again.step, 0)
  assert.equal(again.playing, true)
})

test('obsolete timers cannot advance a paused, resumed, edited, restored or reset run', () => {
  const active = play(visit({ step: 1 }))
  const pending = { type: 'tick', generation: active.generation }
  const paused = play(active)
  const resumed = play(paused)
  const after = tick(active)
  const moved = [
    paused,
    resumed,
    after,
    reducer(active, { type: 'pause' }),
    reducer(active, { type: 'order', order: 'ABAB' }),
    reducer(active, { type: 'mode', mode: 'guard' }),
    reducer(active, { type: 'restore', location: parseReplay('/?step=3') }),
    reducer(active, { type: 'reset' }),
    reducer(active, { type: 'seek', step: 3 }),
  ]
  for (const state of moved) assert.equal(reducer(state, pending), state)
  assert.equal(tick(resumed).step, 2)
  assert.equal(after.step, 2)
})

test('every order edit preserves only the visible shared prefix', () => {
  for (const order of ORDERS) {
    for (const target of ORDERS) {
      if (target === order) continue
      for (let step = 0; step <= 4; step++) {
        const chosen = reducer(visit({ order, step }), { type: 'predict', value: 1 })
        const before = step < 4 ? play(chosen) : chosen
        const branch = reducer(before, { type: 'order', order: target })
        assert.equal(branch.step, Math.min(step, commonPrefix(order, target)))
        assert.equal(branch.order, target)
        assert.equal(branch.mode, before.mode)
        assert.equal(branch.branch, true)
        assert.equal(branch.playing, false)
        assert.equal(branch.prediction, null)
        assert.equal(branch.history, 'push')
        assert.equal(play(branch).branch, false)
      }
    }
  }
})

test('switching strategy cancels the timer, clears the guess and preserves the cursor', () => {
  const active = play(reducer(visit({ order: 'ABBA', step: 3 }), { type: 'predict', value: 2 }))
  const changed = reducer(active, { type: 'mode', mode: 'lock' })
  assert.equal(changed.playing, false)
  assert.equal(changed.step, 3)
  assert.equal(changed.order, 'ABBA')
  assert.equal(changed.mode, 'lock')
  assert.equal(changed.history, 'push')
  assert.equal(changed.prediction, null)
})

test('matrix selection and history restore open the precise turn in a paused state', () => {
  const active = play(visit())
  const selected = reducer(active, { type: 'open', order: 'BAAB', mode: 'guard' })
  assert.equal(selected.playing, false)
  assert.equal(selected.step, 4)
  assert.equal(selected.history, 'push')
  assert.equal(selected.attempted, true)
  const restored = reducer(selected, {
    type: 'restore',
    location: parseReplay('/?order=ABAB&mode=lock&step=2'),
  })
  assert.equal(restored.playing, false)
  assert.equal(restored.step, 2)
  assert.equal(restored.mode, 'lock')
  assert.equal(restored.order, 'ABAB')
  assert.equal(restored.history, 'none')
  assert.equal(restored.prediction, null)
})

test('seeking clamps to the recording and starting over clears the entire attempt', () => {
  const state = visit({ order: 'BABA', mode: 'guard', step: 1 })
  const atEnd = reducer(state, { type: 'seek', step: 7 })
  assert.equal(atEnd.step, 4)
  const atStart = reducer(atEnd, { type: 'seek', step: -1 })
  assert.equal(atStart.step, 0)
  assert.equal(atStart.attempted, true)
  const reset = reducer(atStart, { type: 'reset' })
  assert.equal(reset.step, 0)
  assert.equal(reset.order, 'AABB')
  assert.equal(reset.mode, 'plain')
  assert.equal(reset.playing, false)
  assert.equal(reset.attempted, false)
  assert.equal(reset.prediction, null)
  assert.equal(reset.branch, false)
})
