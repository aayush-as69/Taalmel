export function simulate(story, policy, seed = 17) {
  if (
    !['Reply', 'Worker', 'Partition'].includes(story) ||
    !['Unsafe', 'Control', 'Repair', 'Before commit', 'Conflict'].includes(policy) ||
    (policy === 'Before commit' && story !== 'Worker') ||
    (policy === 'Conflict' && story !== 'Reply') ||
    !Number.isInteger(seed) ||
    seed < 1 ||
    seed > 99
  )
    throw Error('Invalid scenario')
  const split = story === 'Partition',
    safe = policy === 'Repair',
    fault = policy !== 'Control',
    id = 'R' + seed
  let stock = split ? 1 : 2,
    replica = 1,
    records = {},
    log = []
  function step(title) {
    log.push({
      title,
      sql: 'Logical tick ' + log.length,
      state:
        'Stock ' +
        stock +
        ' · ' +
        Object.keys(records).length +
        (Object.keys(records).length === 1 ? ' promise' : ' promises') +
        (split && log.length >= 4 ? ' · 2 intents' : ' · 1 intent') +
        (split ? ' · replica ' + replica : ''),
    })
  }
  function reserve(key, qty = 1) {
    if (records[key])
      return step(records[key] === qty ? 'Return saved receipt' : 'Reject changed payload')
    if (stock < qty) return step('Sold out')
    records[key] = qty
    stock -= qty
    step('Store → committed ' + key)
  }
  step('Client → service · ' + id)
  if (split) {
    step(fault ? 'Replication disconnected' : 'Replication connected')
    reserve(id)
    if (!fault) replica = stock
    step('Replica reads ' + replica)
    if (replica && !safe) {
      records.local = 1
      replica--
      step('Replica accepts another order')
    } else step(safe ? 'Authority unreachable · decline' : 'Sold out')
    replica = stock
    step(records.local ? 'Reconnect · conflicting promises retained' : 'Views agree')
  } else if (story === 'Worker') {
    step('Queue → worker')
    if (policy !== 'Before commit') reserve(id)
    if (fault) {
      step('Crash before ACK')
      step('Restart → redelivery')
      reserve(safe ? id : id + 'b')
    }
    step('Worker → ACK')
  } else {
    reserve(id)
    if (fault) {
      step('Reply lost · client uncertain')
      reserve(policy === 'Unsafe' ? id + 'b' : id, policy === 'Conflict' ? 2 : 1)
    } else step('Client receives receipt')
  }
  return log
}
export const delivery = Object.fromEntries(
  ['Reply', 'Worker', 'Partition'].flatMap((s) =>
    [
      'Unsafe',
      'Repair',
      'Control',
      ...(s === 'Worker' ? ['Before commit'] : s === 'Reply' ? ['Conflict'] : []),
    ].map((p) => [s + ' · ' + p, simulate(s, p)]),
  ),
)
export function grade(key, answers) {
  const score = key.split('').reduce((sum, k, i) => sum + (answers[i] === k ? (i ? 1 : 2) : 0), 0)
  return { score, mastery: score >= 8 && answers.slice(-2) === key.slice(-2) }
}
