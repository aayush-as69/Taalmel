import en from '../src/questions.json' with { type: 'json' }
import hi from '../src/hi.json' with { type: 'json' }
import assert from 'node:assert/strict'
assert.deepEqual(Object.keys(en), Object.keys(hi))
for (const id in en) {
  assert.equal(hi[id].length, en[id].length - 1)
  assert(hi[id].every((x) => /[\u0900-\u097f]/.test(x)))
}
import cases from '../src/cases.json' with { type: 'json' }
import messages from '../src/messages.json' with { type: 'json' }
import { grade } from '../src/model.js'
for (const id in en) {
  const [variant, hindi] = cases[id]
  assert.equal(variant.length, 11)
  assert.equal(hindi.length, 10)
  assert(hindi.every((text) => /[\u0900-\u097f]/.test(text)))
  for (const row of [en[id], variant]) {
    assert.match(row[10], /^[01]{9}$/)
    assert.equal(grade(row[10], row[10]).score, 10)
  }
}
for (const [key, value] of Object.entries(messages)) assert(key && value)
