// Each buyer's first occurrence is their check and the second is their finish.
// Interleaving the two lists preserves that ordering by construction.
function interleave(a, b) {
  if (!a || !b) return [a || b]
  return [
    ...interleave(a.slice(1), b).map((rest) => a[0] + rest),
    ...interleave(a, b.slice(1)).map((rest) => b[0] + rest),
  ]
}

export const ORDERS = Object.freeze(interleave('AA', 'BB'))
export const MODES = Object.freeze(['plain', 'lock', 'guard'])

export function commonPrefix(a, b) {
  let length = 0
  while (length < a.length && length < b.length && a[length] === b[length]) length++
  return length
}

export function swapOrder(order, index) {
  if (!ORDERS.includes(order) || !Number.isInteger(index) || index < 0 || index >= order.length - 1) {
    return order
  }
  return order.slice(0, index) + order[index + 1] + order[index] + order.slice(index + 2)
}

export function neighbors(order) {
  const result = []
  for (let i = 0; i < order.length - 1; i++) {
    const swapped = swapOrder(order, i)
    if (order !== swapped) result.push({ order: swapped, index: i })
  }
  return result
}

export const EDGES = Object.freeze(
  ORDERS.flatMap((from) =>
    neighbors(from)
      .filter(({ order }) => from < order)
      .map(({ order }) => Object.freeze([from, order])),
  ),
)
