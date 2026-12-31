import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
const hashes = JSON.parse(readFileSync('lab/approved.json'))
for (const [id, count] of Object.entries({ transfers: 9, inventory: 27, 'sqlite-wal': 3 })) {
  const raw = readFileSync('src/data/' + id + '.json')
  assert.equal(
    createHash('sha256').update(raw).digest('hex'),
    hashes[id],
    id + ' recording changed. Review before release.',
  )
  const data = JSON.parse(raw)
  assert.equal(Object.keys(data).length, count)
  for (const [name, frames] of Object.entries(data)) {
    assert(frames.length >= 3 && frames.every((f) => f.title && f.state && Array.isArray(f.edges)))
    if (id === 'transfers') {
      assert.match(frames.at(-1).state, /₹900.*₹800.*A\.[12].*B\.[12]/)
      if (name.startsWith('Cycle')) {
        assert.equal(frames[3].edges.length, 1)
        assert.equal(frames[4].edges.length, 2)
        assert.match(frames[5].sql, /40P01/)
      }
    }
    if (name.startsWith('Capacity'))
      assert.match(frames.at(-1).state, name.includes('Serializable') ? /6\/10/ : /12\/10/)
    if (name.startsWith('Dirty'))
      assert(
        frames.some(
          (f) =>
            f.title ===
            'B reads [' + (name.includes('MySQL') && name.includes('Uncommitted') ? 9 : 5) + ']',
        ),
      )
  }
  console.log(id, count)
}
