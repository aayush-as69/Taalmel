import { msg, hindiEnabled } from '../locale.js'
export const strategies = {
  get plain() {
    return msg('Plain read')
  },
  get lock() {
    return msg('Row lock')
  },
  get guard() {
    return msg('Guarded write')
  },
}
export const buyers = ['A', 'B']
export const queries = {
  read: 'SELECT remaining FROM inventory WHERE id = 1;',
  lock: 'SELECT remaining FROM inventory WHERE id = 1 FOR UPDATE;',
  plain: 'UPDATE inventory SET remaining = %s WHERE id = 1;',
  guard:
    'UPDATE inventory SET remaining = remaining - 1 WHERE id = 1 AND remaining > 0 RETURNING remaining;',
  receipt: 'INSERT INTO bookings (buyer) VALUES (%s);',
  commit: 'COMMIT;',
}
export function actionAt(order, i) {
  return msg(order.indexOf(order[i]) === i ? 'Checks' : 'Finishes')
}
export function describe([id, kind, arg]) {
  if (hindiEnabled())
    return {
      read: `${id} ने ${arg} टिकट शेष पढ़े।`,
      wait: `${id} को ${arg} के पूरा होने का इंतज़ार है।`,
      resumed: `${id} ने फिर पढ़ा, ${arg} बचे।`,
      queued: `${id} का अंतिम चरण कतार में है।`,
      booked: `${id} ने बुकिंग कमिट की और टिकट पाया।`,
      sold_out: `${id} ने शून्य देखा और बुकिंग छोड़ दी।`,
      guard_miss: `कोई पंक्ति नहीं बदली। ${id} को टिकट नहीं मिला।`,
    }[kind]
  switch (kind) {
    case 'read':
      return `${id} read ${arg} ${arg === 1 ? 'ticket' : 'tickets'} left.`
    case 'wait':
      return `${id} is waiting for ${arg} to finish.`
    case 'resumed':
      return `${id} resumed and read ${arg} tickets left.`
    case 'queued':
      return `${id} requested checkout while still waiting. The app queued it.`
    case 'booked':
      return `${id} committed the booking and received a ticket.`
    case 'sold_out':
      return `${id} saw zero tickets and skipped the booking.`
    case 'guard_miss':
      return `No row changed, so ${id} received no booking.`
  }
}
export function effect([, kind, arg]) {
  if (hindiEnabled())
    return {
      read: `${arg} शेष`,
      wait: `${arg} की प्रतीक्षा`,
      resumed: `फिर पढ़ा ${arg}`,
      queued: 'कतार में',
      booked: 'बुक हुआ',
      sold_out: 'बिक गया',
      guard_miss: 'पंक्ति नहीं बदली',
    }[kind]
  return {
    read: `Read ${arg} left`,
    wait: `Waiting for ${arg}`,
    resumed: `Read ${arg} on resume`,
    queued: 'Finish queued',
    booked: 'Booked',
    sold_out: 'Sold out',
    guard_miss: 'No row changed',
  }[kind]
}

export function outcome(state, frame) {
  const { step, mode, order } = state
  const [who] = frame.confirmed
  if (step !== 4)
    return {
      title: step ? 'Turn ' + step : 'Ready to begin',
      detail: frame.events.map(describe).join(' '),
    }
  if (!frame.conserved)
    return {
      title: 'One ticket. Two confirmed bookings.',
      detail:
        'Both buyers read 1 and later wrote 0. The second checkout used a stale count, so the stock looks right even with two receipts.',
    }
  const other = who === 'A' ? 'B' : 'A'
  let detail = `${who} finished before ${other} checked. ${other} saw zero tickets and skipped checkout.`
  if (order[0] !== order[1]) {
    if (mode === 'lock')
      detail = `${who} locked the ticket first. ${other} had to wait and read 0 after ${who} committed.`
    if (mode === 'guard')
      detail = `Both saw 1, but ${who} updated first. The stock check in ${other}’s update failed, so it returned no row.`
  }
  if (hindiEnabled())
    return {
      title: `${who} को टिकट मिला।`,
      detail:
        order[0] === order[1]
          ? `${who} ने पहले पूरा किया। ${other} को शून्य टिकट दिखे।`
          : mode === 'lock'
            ? `${who} ने पहले लॉक लिया। ${other} ने प्रतीक्षा के बाद शून्य पढ़ा।`
            : `दोनों ने 1 पढ़ा। ${who} ने पहले लिखा। ${other} की शर्त विफल हुई।`,
    }
  return { title: `Buyer ${who} got the ticket.`, detail }
}

export function explainEvent(event, mode, buyers) {
  const info = eventInfo(event, mode, buyers)
  if (!hindiEnabled()) return info
  const [who, kind, value] = event
  const [db, app] = {
    read: [
      `पठन का परिणाम ${value}।` + (mode === 'lock' ? ' लेन-देन समाप्त होने तक पंक्ति लॉक है।' : ''),
      `${who} ने यह संख्या सहेजी।`,
    ],
    resumed: [`रुका हुआ पठन फिर चला। परिणाम ${value}।`, `${who} ने नया मान सहेजा।`],
    wait: [`${value} के पास पंक्ति लॉक है।`, `${who} को अभी नया मान नहीं मिला।`],
    queued: ['पहला पठन अभी रुका है।', 'ऐप ने अनुरोध कतार में रखा। व्यस्त कनेक्शन पर नया SQL नहीं भेजा।'],
    booked: [
      'एक पंक्ति बदली। शेष शून्य है और बुकिंग कमिट हुई।',
      `${who} ने पहले ${buyers[who].seen} देखा। रसीद कमिट के बाद मिली।`,
    ],
    guard_miss: ['कोई पंक्ति शर्त पर खरी नहीं उतरी।', 'बुकिंग नहीं हुई और रसीद जारी नहीं हुई।'],
    sold_out: ['लेन-देन बिना बुकिंग बंद हुआ।', `${who} को शून्य दिखा इसलिए ऐप ने बदलाव नहीं किया।`],
  }[kind]
  return { ...info, db, app }
}
function eventInfo(event, mode, buyers) {
  const [who, kind, value] = event
  const check = mode === 'lock' ? queries.lock : queries.read
  const cached = buyers[who].seen
  switch (kind) {
    case 'read':
    case 'resumed':
      return {
        sql: check,
        db: `${kind === 'resumed' ? 'The blocked read resumed. ' : ''}Returned ${value}.${mode === 'lock' ? ' The row is locked until this transaction ends.' : ''}`,
        app: `Buyer ${who} saved ${value} as the last observed count.`,
      }
    case 'wait':
      return {
        sql: check,
        db: `${value} holds the row lock. ${who}’s read has not returned.`,
        app: 'The buyer has no new count to use.',
      }
    case 'queued':
      return {
        sql: null,
        db: 'The earlier read is still waiting.',
        app: 'The runner queues the finish. It sends no new SQL on the busy connection.',
      }
    case 'booked':
      return {
        sql: [mode === 'guard' ? queries.guard : queries.plain, queries.receipt, queries.commit].join(
          '\n',
        ),
        db:
          mode === 'guard'
            ? 'One row changed. The returned count of 0 is a successful update. The booking committed.'
            : 'The update wrote 0 and the booking committed.',
        app:
          mode === 'guard'
            ? `${who} saw ${cached} earlier. A returned row allowed the booking. The receipt followed commit.`
            : `${who} used the cached value ${cached} and bound ${cached - 1} to the update. The receipt followed commit.`,
      }
    case 'guard_miss':
      return {
        sql: [queries.guard, queries.commit].join('\n'),
        db: 'No row met the condition. The update returned no row.',
        app: `${who} had seen ${cached}. The app skipped the booking and issued no receipt.`,
      }
    case 'sold_out':
      return {
        sql: queries.commit,
        db: 'The transaction closed without a booking.',
        app: `${who} saw 0, so the app skipped the write.`,
      }
  }
}
