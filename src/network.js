export const starts = ['Reply', 'Worker', 'Partition']
export function actions(s) {
  if (s.clock >= 32 || s.phase === 'done') return []
  const menu = {
    ready: ['Send'],
    sent: ['Commit'],
    pending: ['Lose reply', 'Receive'],
    unknown: ['Inspect status', 'Retry original', 'Retry new ID', 'Change payload'],
    queued: ['Persist safely', 'Persist without ID', 'Crash'],
    saved: ['Acknowledge', 'Crash'],
    down: ['Restart'],
    linked: ['Disconnect', 'Reserve'],
    isolated: ['Reserve'],
    reserved: ['Read replica'],
    stale: ['Require authority', 'Approve locally'],
    reconcile: ['Reconnect'],
  }
  const options = menu[s.phase]
  return s.clock < 30 ? [...options, 'Delay'] : options
}
export function transition(previous, event) {
  if (!actions(previous).includes(event)) throw Error('Invalid action at this checkpoint')
  const s = { ...previous, records: { ...previous.records }, clock: previous.clock + 1, event }
  const key = 'R' + s.seed
  function commit(id, quantity = 1) {
    if (s.records[id]) return s.records[id] === quantity ? 'Original receipt' : 'Payload conflict'
    if (!s.stock) return 'Sold out'
    s.records[id] = quantity
    s.stock--
    return 'Reserved ' + id
  }
  switch (event) {
    case 'Delay':
      break
    case 'Send':
      s.phase = 'sent'
      s.client = 'Pending'
      break
    case 'Commit':
      commit(key)
      s.phase = 'pending'
      break
    case 'Receive':
      s.client = 'Confirmed'
      s.phase = 'done'
      break
    case 'Lose reply':
      s.client = 'Unknown'
      s.phase = 'unknown'
      break
    case 'Inspect status':
      s.client = s.records[key] ? 'Confirmed' : 'Unknown'
      s.phase = 'done'
      break
    case 'Retry original':
    case 'Change payload':
    case 'Retry new ID':
      s.client = commit(event === 'Retry new ID' ? key + 'b' : key, event === 'Change payload' ? 2 : 1)
      s.phase = 'done'
      break
    case 'Persist safely':
    case 'Persist without ID':
      s.client = commit(event === 'Persist safely' ? key : key + '-' + s.clock)
      s.phase = 'saved'
      break
    case 'Crash':
      s.worker = 'Stopped'
      s.client = 'No acknowledgement'
      s.phase = 'down'
      break
    case 'Restart':
      s.worker = 'Running'
      s.phase = 'queued'
      break
    case 'Acknowledge':
      s.queue = 0
      s.phase = 'done'
      break
    case 'Disconnect':
      s.connected = false
      s.phase = 'isolated'
      break
    case 'Reserve':
      s.client = commit(key)
      if (s.connected) s.replica = s.stock
      s.phase = 'reserved'
      break
    case 'Read replica':
      s.client = 'Replica shows ' + s.replica
      s.phase = 'stale'
      break
    case 'Require authority':
    case 'Approve locally':
      if (!s.connected && event === 'Approve locally' && s.replica) {
        s.records.local = 1
        s.replica--
        s.client = 'Second promise'
      } else s.client = s.connected ? 'Sold out' : 'Unavailable until reconnect'
      s.phase = s.connected ? 'done' : 'reconcile'
      break
    case 'Reconnect':
      s.connected = true
      s.replica = s.stock
      s.client = s.records.local ? 'Conflicting promises retained' : 'Views agree'
      s.phase = 'done'
      break
  }
  return s
}
export function replay(story, seed, log) {
  if (
    !starts.includes(story) ||
    !Number.isInteger(seed) ||
    seed < 1 ||
    seed > 99 ||
    !Array.isArray(log) ||
    log.length > 32
  )
    throw Error('Invalid simulation')
  const initial = {
    clock: 0,
    seed,
    phase: { Reply: 'ready', Worker: 'queued', Partition: 'linked' }[story],
    event: 'Start',
    stock: story === 'Partition' ? 1 : 2,
    records: {},
    client: 'Waiting',
  }
  if (story === 'Worker') Object.assign(initial, { worker: 'Running', queue: 1 })
  if (story === 'Partition') Object.assign(initial, { replica: 1, connected: true })
  const states = [initial]
  for (const a of log) states.push(transition(states.at(-1), a))
  return states
}
export function decode(encoded) {
  if (encoded.length > 1500) throw Error('Too large')
  const [v, story, seed, log, cursor] = JSON.parse(encoded)
  const states = replay(story, seed, log)
  if (
    v !== 1 ||
    !Number.isInteger(cursor) ||
    !states[cursor] ||
    JSON.stringify([1, story, seed, log, cursor]) !== encoded
  )
    throw Error('Invalid replay')
  return { story, seed, log, cursor }
}
