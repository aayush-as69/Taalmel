import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'
import { grade } from '../src/model.js'
import initial from '../src/questions.json' with { type: 'json' }
import variants from '../src/cases.json' with { type: 'json' }
const fixtures = []
for (const lesson of Object.keys(initial)) {
  for (const q of [initial[lesson], variants[lesson][0]]) {
    for (let i = 0; i < 512; i++) fixtures.push([q.at(-1), i.toString(2).padStart(9, '0')])
    fixtures.push([q.at(-1), '---------'])
  }
}
const server = JSON.parse(
  execFileSync(
    'python',
    [
      '-c',
      `from classroom.service import grade
import json,sys
json.dump([grade([key],answer) for key,answer in json.load(sys.stdin)],sys.stdout)`,
    ],
    { input: JSON.stringify(fixtures) },
  ),
)
assert.deepEqual(
  server,
  fixtures.map(([key, answer]) => {
    const { score, mastery } = grade(key, answer)
    return [score, mastery]
  }),
)
console.log(fixtures.length, 'server/practice score and mastery pairs match')
