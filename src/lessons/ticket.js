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
export function hindiRequest([buyer, action]) {
  return action === 'check'
    ? `${buyer} ने पूछा कि कितने टिकट बचे हैं।`
    : `${buyer} ने बुकिंग पूरी करने का अनुरोध किया।`
}

export function describe([id, kind, arg]) {
  if (hindiEnabled())
    return {
      read: arg === 1 ? `${id} को दिखा कि 1 टिकट बचा है।` : `${id} को दिखा कि कोई टिकट नहीं बचा।`,
      wait: `${id} को इंतज़ार है कि ${arg} लॉक छोड़े।`,
      resumed: `लॉक छूटने पर ${id} को गिनती मिली। बचे टिकट · ${arg}।`,
      queued: `${id} को अभी तक गिनती नहीं मिली। इसलिए ऐप ने बुकिंग का अनुरोध कतार में रख दिया।`,
      booked: `${id} की बुकिंग पक्की हुई और उसे टिकट मिला।`,
      sold_out: `कोई टिकट नहीं बचा था, इसलिए ${id} ने बुकिंग नहीं की।`,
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
      wait: `${arg} का इंतज़ार`,
      resumed: `अब ${arg} शेष`,
      queued: 'कतार में',
      booked: 'बुक हुआ',
      sold_out: 'टिकट नहीं बचा',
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
          ? `${other} के जाँचने से पहले ही ${who} ने आखिरी टिकट बुक कर लिया। ${other} के लिए कोई टिकट नहीं बचा।`
          : mode === 'lock'
            ? `${who} ने पहले लॉक लिया। ${other} को इंतज़ार करना पड़ा। जब ${who} की बुकिंग पक्की हुई और लॉक छूटा, तब ${other} को दिखा कि कोई टिकट नहीं बचा।`
            : `दोनों को दिखा कि 1 टिकट बचा है। ${who} ने पहले बुक कर लिया। ${other} की बारी में दोबारा जाँच हुई तो कोई टिकट नहीं बचा था। इसलिए UPDATE से कोई पंक्ति नहीं मिली।`,
    }
  return { title: `Buyer ${who} got the ticket.`, detail }
}

export function explainEvent(event, mode, buyers) {
  const info = eventInfo(event, mode, buyers)
  if (!hindiEnabled()) return info
  const [who, kind, value] = event
  const [db, app] = {
    read: [
      `बचे हुए टिकटों की संख्या ${value} मिली।` +
        (mode === 'lock' ? ` लेन-देन खत्म होने तक इस पंक्ति का लॉक ${who} के पास है।` : ''),
      `ऐप ने ${who} को दिखी गिनती सहेज ली।`,
    ],
    resumed: [
      `इंतज़ार के बाद ${who} को गिनती मिली · ${value}। अब लेन-देन खत्म होने तक इस पंक्ति का लॉक ${who} के पास है।`,
      `ऐप ने ${who} को दिखी नई गिनती सहेज ली।`,
    ],
    wait: [`${value} ने टिकट वाली पंक्ति लॉक कर रखी है।`, `${who} को अभी गिनती नहीं मिली।`],
    queued: [
      'गिनती का अनुरोध अभी रुका है।',
      'ऐप ने बुकिंग का अनुरोध कतार में रख दिया। इस कनेक्शन पर अभी कोई नया SQL नहीं भेजा गया।',
    ],
    booked:
      mode === 'guard'
        ? [
            'एक पंक्ति बदली और जवाब में 0 मिला। इसका मतलब है कि आखिरी टिकट बुक हो गया।',
            `${who} को पहले 1 टिकट बचा दिखा था। UPDATE से पंक्ति मिली, इसलिए ऐप ने बुकिंग दर्ज की। कमिट होने के बाद ही रसीद मिली।`,
          ]
        : [
            'बचे टिकटों की संख्या 0 लिखी गई और बुकिंग पक्की हो गई।',
            `ऐप ने ${who} को पहले दिखी गिनती ${buyers[who].seen} में से 1 घटाकर 0 लिखा। रसीद कमिट के बाद मिली।`,
          ],
    guard_miss: [
      'टिकट नहीं बचा था। UPDATE से कोई पंक्ति नहीं मिली।',
      `${who} को पहले 1 टिकट बचा दिखा था। दोबारा जाँच में टिकट नहीं मिला, इसलिए बुकिंग नहीं हुई और रसीद भी नहीं मिली।`,
    ],
    sold_out: [
      'लेन-देन बिना बुकिंग के खत्म हुआ।',
      `${who} को दिखा कि कोई टिकट नहीं बचा था, इसलिए ऐप ने गिनती नहीं बदली।`,
    ],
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
