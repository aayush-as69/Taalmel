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
