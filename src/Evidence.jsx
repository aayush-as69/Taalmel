function Actor({ name }) {
  return <b className={'actor actor' + name}>{name}</b>
}
export function Evidence({ id, frames, n, seek }) {
  const f = frames[n]
  const prefix = frames.slice(0, n + 1)
  if (id === 'transfers') {
    const [balances, posted] = f.state.split('|')
    return (
      <>
        {f.edges.map((e) => {
          const [a, b, account] = e.split(/ → | · /)
          return (
            <button
              key={e}
              className="edge"
              onClick={() => seek(prefix.findIndex((row) => row.edges.includes(e)))}
            >
              <Actor name={a} /> → <Actor name={b} />{' '}
              <span>
                {a} waits for {b} on {account}
              </span>
            </button>
          )
        })}
        {f.edges.length === 2 && (
          <p>Both requests are blocked. Neither transfer can release its locks by finishing.</p>
        )}
        <div className="accounts">
          {balances.split(' · ').map((row) => {
            const [key, value] = row.trim().split(/\s+/)
            return (
              <div key={key}>
                <small>Account {key}</small>
                <strong>{value}</strong>
              </div>
            )
          })}
        </div>
        <p>{posted.trim() || 'No committed postings'}</p>
        {f.sql.startsWith('40P01') && (
          <p>
            The aborted attempt has no ledger entry. Retry the entire transfer after the survivor
            commits.
          </p>
        )}
      </>
    )
  }
  return (
    <>
      <p className="balances">{f.state}</p>
      {id === 'delivery' ? (
        <p>
          {prefix.some((row) => row.title.includes('Reply lost'))
            ? 'Client status unknown until a receipt returns. The store keeps every committed change.'
            : 'One tick per event. Only the selected fault interrupts delivery.'}
        </p>
      ) : (
        <div className="accounts">
          {['A', 'B'].map((name) => (
            <div key={name}>
              <Actor name={name} />
              <span>
                {prefix
                  .filter((x) => x.title.startsWith(name + ' reads'))
                  .map((x) => x.title.slice(8))
                  .join(' → ') || 'No reads yet'}
              </span>
            </div>
          ))}
        </div>
      )}
    </>
  )
}
export function Decisions({ id, keys, r, n, frames, branch }) {
  if (id !== 'delivery') return null
  const [story] = keys[r].split(' · ')
  const options = keys
    .map((k, i) => ({ i, label: k.split(' · ')[1] }))
    .filter(({ i }) => i !== r && keys[i].startsWith(story) && n < frames.length - 1)
  return (
    <div>
      {options.map(({ i, label }) => (
        <button key={i} onClick={() => branch(i)}>
          {
            {
              Unsafe:
                story === 'Reply'
                  ? 'Retry with new ID'
                  : story === 'Worker'
                    ? 'Redeliver without deduplication'
                    : 'Allow local writes',
              Repair:
                story === 'Reply'
                  ? 'Retry R17'
                  : story === 'Worker'
                    ? 'Deduplicate on restart'
                    : 'Require authority',
              Control: 'Remove fault',
              Conflict: 'Change R17 payload',
              'Before commit': 'Crash before commit',
            }[label]
          }
        </button>
      ))}
    </div>
  )
}
