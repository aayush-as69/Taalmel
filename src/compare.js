// Match requests in order, leaving a gap when only one trace reached a checkpoint.
function request({ title }, i) {
  if (!i) return 'start'
  return title
    .replace(/ reads .*/, ' reads')
    .replace(/ holds \d+$/, ' holds')
    .replace(/ on \d+$/, '')
    .replace(/Store → committed .*/, 'Store → committed')
}
export function align(left, right) {
  if (!right) return { left, right, diff: -1 }
  const a = left.map(request),
    b = right.map(request)
  const dp = Array.from({ length: a.length + 1 }, () => Array(b.length + 1).fill(0))
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--)
      dp[i][j] = a[i] === b[j] ? 1 + dp[i + 1][j + 1] : Math.max(dp[i + 1][j], dp[i][j + 1])
  let i = 0,
    j = 0
  const l = [],
    r = []
  while (i < a.length || j < b.length) {
    const both = a[i] === b[j]
    const first =
      both ||
      j === b.length ||
      (i < a.length &&
        (dp[i + 1][j] > dp[i][j + 1] || (dp[i + 1][j] === dp[i][j + 1] && !b[j].includes('waits'))))
    l.push(first ? left[i++] : null)
    r.push(both || !first ? right[j++] : null)
  }
  return {
    left: l,
    right: r,
    diff: l.findIndex((f, k) => !f || !r[k] || f.title !== r[k].title || f.state !== r[k].state),
  }
}
export function position(frames, n) {
  return Math.max(0, frames.slice(0, n + 1).filter(Boolean).length - 1)
}
