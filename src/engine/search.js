import { ORDERS, neighbors } from './orders.js'
import { isConserved } from './selectors.js'
import { getRun } from './recording.js'

function reconstruct(parents, goal) {
  const path = [goal]
  const swaps = []
  for (let edge = parents.get(goal); edge; edge = parents.get(edge.from)) {
    path.unshift(edge.from)
    swaps.unshift(edge.index)
  }
  return { path, swaps }
}

// Count an order only after observing its result. A queued neighbor isn't a
// checked case. A bounded search may be inconclusive even on a connected graph.
export function findFailure(db, mode, order, limit = ORDERS.length) {
  if (!Number.isInteger(limit) || limit < 0) throw new RangeError('Invalid search limit.')
  const queue = [order]
  const parents = new Map([[order, null]])
  let explored = 0
  while (explored < queue.length && explored < limit) {
    const current = queue[explored++]
    const final = getRun(db, mode, current).frames.at(-1)
    if (!isConserved(final)) {
      return {
        ...reconstruct(parents, current),
        explored,
        complete: explored === ORDERS.length,
        capped: false,
      }
    }
    for (const next of neighbors(current)) {
      if (parents.has(next.order)) continue
      parents.set(next.order, { from: current, index: next.index })
      queue.push(next.order)
    }
  }
  const complete = explored === ORDERS.length
  return { path: [], swaps: [], explored, complete, capped: !complete }
}
