import { readFile } from 'node:fs/promises'
import { parseRecording, MODES, ORDERS, getRun, isConserved } from '../src/engine/index.js'

const bundled = new URL('../public/traces/last-ticket-v1.json', import.meta.url)
const file = process.argv[2] || bundled

try {
  const db = parseRecording(await readFile(file, 'utf8'))
  const frames = db.runs.reduce((count, run) => count + run.frames.length, 0)
  console.log('Verified', db.case, 'on PostgreSQL', db.postgres, '/', db.isolation)
  console.log(
    db.runs.length,
    'recordings,',
    frames,
    'frames,',
    frames + db.runs.length,
    'selectable states.',
  )
  for (const mode of MODES) {
    const failed = ORDERS.filter((order) => !isConserved(getRun(db, mode, order).frames.at(-1)))
    console.log(mode, failed.length, 'oversold orders out of', ORDERS.length, failed.join(' '))
  }
} catch (error) {
  console.error('Recording verification failed.', error.message)
  process.exitCode = 1
}
