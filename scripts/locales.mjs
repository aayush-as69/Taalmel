import en from '../src/questions.json' with { type: 'json' }
import hi from '../src/hi.json' with { type: 'json' }
import assert from 'node:assert/strict'
assert.deepEqual(Object.keys(en), Object.keys(hi))
for (const id in en) {
  assert.equal(hi[id].length, en[id].length - 1)
  assert(hi[id].every((x) => /[\u0900-\u097f]/.test(x)))
}
