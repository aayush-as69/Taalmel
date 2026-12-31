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

// Exercise the production translator on every recorded title, state and guided simulation.
import { readFileSync } from 'node:fs'
import { msg, changeLanguage } from '../src/locale.js'
import { delivery } from '../src/model.js'
import { actions, replay, starts } from '../src/network.js'
globalThis.document = { documentElement: {} }
globalThis.window = { dispatchEvent() {} }
changeLanguage()
const check = (value) => {
  assert.doesNotMatch(msg(value).replace('SQLite', ''), /[a-z]{3}/, value)
}
for (const id of Object.keys(en)) {
  check(id)
  if (id === 'last-ticket') continue
  const pack =
    id === 'delivery'
      ? delivery
      : JSON.parse(readFileSync(new URL('../src/data/' + id + '.json', import.meta.url)))
  for (const frames of Object.values(pack))
    for (const frame of frames) {
      check(frame.title)
      check(frame.state)
      if (id === 'delivery') check(frame.sql)
    }
}
for (const story of starts) {
  const queue = [[]],
    seen = new Set()
  for (const log of queue) {
    const state = replay(story, 17, log).at(-1)
    check(state.event)
    check(state.client)
    if (state.worker) check(state.worker)
    const key = [state.phase, state.connected, state.stock, state.replica].join()
    if (seen.has(key)) continue
    seen.add(key)
    for (const a of actions(state)) {
      check(a)
      queue.push([...log, a])
    }
  }
}
for (const [key, value] of Object.entries(messages)) {
  const slots = (s) => s.match(/%s|\{\w+\}/g)?.sort() || []
  assert.deepEqual(slots(key), slots(value), key)
}
changeLanguage()
assert.equal(msg('inventory'), 'inventory')
