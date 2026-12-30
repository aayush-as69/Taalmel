import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import {
  MODES,
  ORDERS,
  EDGES,
  DEFAULT_STATE,
  swapOrder,
  commonPrefix,
  neighbors,
  parseRecording,
  getRun,
  selectFrame,
  findFailure,
  parseReplay,
  replayPath,
  exportReplay,
  exportName,
  importReplay,
} from '../../src/engine/index.js'

const db = parseRecording(
  readFileSync(new URL('../../public/traces/last-ticket-v1.json', import.meta.url), 'utf8'),
)

test('six possible orders connected by exactly six undirected adjacent swaps', () => {
  const expectedEdges = ['AABB-ABAB', 'ABAB-ABBA', 'ABAB-BAAB', 'ABBA-BABA', 'BAAB-BABA', 'BABA-BBAA']
  assert.deepEqual(EDGES.map((pair) => pair.join('-')).sort(), expectedEdges)
  assert.deepEqual(neighbors('ABAB'), [
    { order: 'BAAB', index: 0 },
    { order: 'AABB', index: 1 },
    { order: 'ABBA', index: 2 },
  ])
  for (const order of ORDERS) {
    for (const { order: next, index } of neighbors(order)) {
      assert.equal(commonPrefix(order, next), index)
      assert.equal(swapOrder(next, index), order)
      assert.equal(swapOrder(order, index), next)
      assert.ok(ORDERS.includes(next))
    }
  }
})

test('invalid swaps and same-buyer edits cannot change the order', () => {
  for (const index of [-1, 0, 2, 3, 10, null, NaN, 1.1, '1'])
    assert.equal(swapOrder('AABB', index), 'AABB')
  assert.equal(swapOrder('AAAB', 2), 'AAAB')
  assert.equal(commonPrefix('AABB', 'AABB'), 4)
  assert.equal(commonPrefix('AB', 'ABAB'), 2)
  assert.equal(commonPrefix('ABAB', 'BABA'), 0)
})

test('BFS finds the shortest change in both directions and recognizes a zero-distance failure', () => {
  for (const [start, target] of [
    ['AABB', 'ABAB'],
    ['BBAA', 'BABA'],
  ]) {
    const result = findFailure(db, 'plain', start)
    assert.deepEqual(result.path, [start, target])
    assert.deepEqual(result.swaps, [1])
    assert.equal(result.explored, 2)
    assert.equal(result.capped, false)
    assert.deepEqual(findFailure(db, 'plain', start), result)
  }
  for (const broken of ['ABAB', 'ABBA', 'BAAB', 'BABA']) {
    const result = findFailure(db, 'plain', broken)
    assert.deepEqual(result.path, [broken])
    assert.deepEqual(result.swaps, [])
    assert.equal(result.explored, 1)
  }
})

test('search explores every safe order once and distinguishes exhausted and capped results', () => {
  for (const mode of ['lock', 'guard']) {
    for (const order of ORDERS) {
      assert.deepEqual(findFailure(db, mode, order), {
        path: [],
        swaps: [],
        explored: 6,
        complete: true,
        capped: false,
      })
      for (const limit of [0, 1, 2, 5]) {
        const result = findFailure(db, mode, order, limit)
        assert.equal(result.explored, limit)
        assert.equal(result.complete, false)
        assert.equal(result.capped, true)
        assert.deepEqual(result.path, [])
      }
    }
  }
  assert.throws(() => findFailure(db, 'lock', 'AABB', -1), RangeError)
  assert.throws(() => findFailure(db, 'lock', 'ABAA'), /Missing recording/)
})

test('search reads committed state, ignores stale flags, and breaks shortest-path ties left to right', () => {
  // Synthetic search-only graph, kept out of production recordings.
  const index = Object.create(null)
  for (const order of ORDERS) {
    const fail = ['BAAB', 'ABBA'].includes(order)
    index['guard/' + order] = {
      strategy: 'guard',
      order,
      conserved: fail,
      frames: [{ remaining: 0, confirmed: fail ? ['A', 'B'] : ['A'] }],
    }
  }
  const result = findFailure({ index }, 'guard', 'AABB')
  assert.deepEqual(result.path, ['AABB', 'ABAB', 'BAAB'])
  assert.deepEqual(result.swaps, [1, 0])
  assert.equal(result.explored, 3)
  delete index['guard/ABAB']
  assert.throws(() => findFailure({ index }, 'guard', 'AABB'), /Missing recording/)
})

test('valid paths, omitted defaults and waiting turn in the documented deep link', () => {
  const example = { order: 'ABAB', mode: 'lock', step: 2 }
  const path = '/lab/last-ticket/v1?order=ABAB&mode=lock&step=2'
  assert.equal(replayPath(example), path)
  const parsed = parseReplay('https://example.test' + path)
  assert.deepEqual(parsed, { ...example, error: null })
  const waiting = selectFrame(getRun(db, parsed.mode, parsed.order), parsed.step)
  assert.equal(waiting.buyers.B.waitingFor, 'A')
  assert.equal(waiting.remaining, 1)
  assert.deepEqual(waiting.confirmed, [])
  for (const entry of [
    '/',
    '/index.html',
    '/lab/last-ticket/v1/',
    '/lab/last-ticket/v1/index.html',
    'file:///C:/App/Taalmel.html',
  ]) {
    assert.deepEqual(parseReplay(entry), { ...DEFAULT_STATE, error: null })
  }
  assert.deepEqual(parseReplay('/?mode=lock'), { ...DEFAULT_STATE, mode: 'lock', error: null })
})

test('malformed links discard all fields and explain the recovery', () => {
  const invalid = [
    'https://[',
    '/lab/last-ticket/v2?order=ABBA',
    '/lab/x/v1',
    '/lab/last-ticket/v1/extra',
    '/?unknown=1',
    '/?mode=lock&mode=lock',
    '/?mode=guard&%6Dode=lock',
    '/?order=BABA&order=AABB',
    '/?order=baba',
    '/?order=AABA',
    '/?order=',
    '/?mode=plain%20',
    '/?mode=write',
    '/?mode=',
    '/?mode=lock&step=1&step=4',
    '/?step=-1',
    '/?step=5',
    '/?step=0.0',
    '/?step=+1',
    '/?step=02',
    '/?step=',
    '/?step=3%00',
    '/?step=2%0a',
    '/?step=4e0',
    '/?step=NaN',
    '/?step=%zz',
  ]
  for (const url of invalid) {
    const { error, ...state } = parseReplay(url)
    assert.ok(error, url)
    assert.deepEqual(state, DEFAULT_STATE, url)
  }
  assert.match(parseReplay('/lab/last-ticket/v0').error, /version/)
})

test('all 90 selectable snapshots survive both URL and JSON round trips', () => {
  for (const mode of MODES) {
    for (const order of ORDERS) {
      for (let step = 0; step <= 4; step++) {
        const state = { mode, order, step }
        const uiState = { ...state, guess: 'private', playing: true, theme: 'dark' }
        const path = replayPath(uiState)
        assert.deepEqual(parseReplay(path), { ...state, error: null })
        assert.equal(path.includes('private'), false)
        const payload = exportReplay(db, uiState)
        assert.deepEqual(Object.keys(payload).sort(), [
          'case',
          'exportVersion',
          'isolation',
          'postgres',
          'repetitions',
          'run',
          'step',
        ])
        assert.equal(payload.exportVersion, 1)
        assert.deepEqual(payload.run, getRun(db, mode, order))
        assert.equal(payload.run.frames.length, 4)
        const saved = importReplay(db, JSON.parse(JSON.stringify(payload)))
        assert.deepEqual(saved, state)
        assert.deepEqual(
          selectFrame(getRun(db, saved.mode, saved.order), saved.step),
          selectFrame(payload.run, step),
        )
      }
    }
  }
  assert.equal(
    exportName({ order: 'ABAB', mode: 'lock', step: 2 }),
    'taalmel-last-ticket-v1-ABAB-lock-step2.json',
  )
})

test('exports reject invalid state and imports cannot corrupt the recording', () => {
  for (const change of [{ step: 1.5 }, { mode: 'other' }, { order: 'AAAA' }]) {
    const invalid = { ...DEFAULT_STATE, ...change }
    assert.throws(() => replayPath(invalid), RangeError)
    assert.throws(() => exportName(invalid), RangeError)
    assert.throws(() => exportReplay(db, invalid), RangeError)
  }
  const payload = exportReplay(db, DEFAULT_STATE)
  for (const change of [
    { step: 5 },
    { exportVersion: 2 },
    { case: 'other' },
    { postgres: '16.99' },
    { run: {} },
    { repetitions: 0 },
    { extra: true },
  ])
    assert.throws(() => importReplay(db, { ...payload, ...change }))
  payload.run.frames[0].remaining = 0
  assert.throws(() => importReplay(db, payload))
  assert.equal(getRun(db, 'plain', 'AABB').frames[0].remaining, 1)
})
