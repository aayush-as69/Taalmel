import test from 'node:test'
import assert from 'node:assert/strict'
import { simulate, grade } from '../../src/model.js'
test('mastery requires both transfer answers', () => {
  assert.deepEqual(grade('111111111', '111111110'), { score: 9, mastery: false })
  assert.deepEqual(grade('111111111', '011111111'), { score: 8, mastery: true })
})
for (const story of ['Reply', 'Worker', 'Partition'])
  test(story, () => {
    const safe = simulate(story, 'Repair')
    assert.deepEqual(safe, simulate(story, 'Repair'))
    assert.match(safe.at(-1).state, /1 promise/)
    assert.match(simulate(story, 'Unsafe').at(-1).state, /2 promises/)
    assert.match(simulate(story, 'Control').at(-1).state, /1 promise/)
  })
test('crash before commit and conflicting reuse', () => {
  assert.match(simulate('Worker', 'Before commit').at(-1).state, /1 promise/)
  assert.match(simulate('Reply', 'Conflict').at(-1).title, /Reject/)
  assert.throws(() => simulate('Worker', 'Unknown'))
})

import { align, position } from '../../src/compare.js'
import { decode, replay, actions } from '../../src/network.js'
import inventory from '../../src/data/inventory.json' with { type: 'json' }
test('All comparison timelines preserve causal order and every original frame', () => {
  for (const a of Object.values(inventory))
    for (const b of Object.values(inventory)) {
      const { left, right } = align(a, b)
      assert.deepEqual(left.filter(Boolean), a)
      assert.deepEqual(right.filter(Boolean), b)
      assert.equal(left.length, right.length)
      left.forEach((f, i) => {
        if (f) assert.equal(a[position(left, i)], f)
      })
    }
  const { left, right } = align(Object.values(inventory)[0], Object.values(inventory)[17])
  assert.equal(left[2], null)
  assert.equal(right[2].title, 'B waits for A')
})
test('Network branches validate every action and preserve deterministic prefixes', () => {
  const prefix = ['Send', 'Delay', 'Commit', 'Lose reply']
  const log = [...prefix, 'Retry original']
  const input = decode(JSON.stringify([1, 'Reply', 19, log, 4]))
  const run = replay(input.story, input.seed, input.log)
  assert.equal(run[4].client, 'Unknown')
  assert.deepEqual(run.slice(0, 5), replay('Reply', 19, prefix))
  assert.equal(run[5].stock, 1)
  assert.equal(replay('Reply', 19, [...prefix, 'Retry new ID']).at(-1).stock, 0)
  assert.equal(replay('Reply', 19, [...prefix, 'Change payload']).at(-1).client, 'Payload conflict')
  assert.throws(() => decode('[1,"Reply",17,["Commit"],1]'))
  assert.throws(() => decode('[1,"Worker",17,[],4]'))
  assert.throws(() => decode('[1,"Worker",17,[],0,1]'))
})
test('Crash, redelivery, reconciliation and terminal state are observable', () => {
  const worker = replay('Worker', 17, [
    'Persist safely',
    'Crash',
    'Restart',
    'Persist safely',
    'Acknowledge',
  ])
  assert.equal(worker[2].queue, 1)
  assert.equal(worker.at(-1).stock, 1)
  assert.equal(worker.at(-1).queue, 0)
  assert.equal(replay('Worker', 17, ['Crash', 'Restart', 'Persist safely']).at(-1).stock, 1)
  assert.equal(
    replay('Partition', 17, [
      'Disconnect',
      'Reserve',
      'Read replica',
      'Approve locally',
      'Reconnect',
    ]).at(-1).client,
    'Conflicting promises retained',
  )
  assert.deepEqual(actions(replay('Worker', 17, Array(16).fill(['Crash', 'Restart']).flat()).at(-1)), [])
})

import { unpack } from '../../src/catalog.js'
test('Optional evidence failures stay isolated', () => {
  assert.equal(unpack('{', 3), null)
  assert.equal(unpack('{"bad":[{"title":"fake"}]}', 1), null)
  assert.equal(unpack(JSON.stringify(inventory), 26), null)
  assert.deepEqual(unpack(JSON.stringify(inventory), 27), inventory)
})
