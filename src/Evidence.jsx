import { hindiEnabled, msg } from './locale.js'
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
              onClick={() => seek(prefix.findIndex((row) => row?.edges.includes(e)))}
            >
              <Actor name={a} /> → <Actor name={b} />{' '}
              <span>
                {hindiEnabled()
                  ? `खाता ${account} अभी ${b} ने लॉक कर रखा है। ${a} को इंतज़ार है कि ${b} लॉक छोड़े।`
                  : `${a} waits for ${b} on ${account}`}
              </span>
            </button>
          )
        })}
        {f.edges.length === 2 && (
          <p>{msg('Both requests are blocked. Neither transfer can release its locks by finishing.')}</p>
        )}
        <div className="accounts">
          {balances.split(' · ').map((row) => {
            const [key, value] = row.trim().split(/\s+/)
            return (
              <div key={key}>
                <small>
                  {msg('Account')} {key}
                </small>
                <strong>{value}</strong>
              </div>
            )
          })}
        </div>
        <p>{posted.trim() || msg('No committed postings')}</p>
        {f.sql.startsWith('40P01') && (
          <p>
            {msg(
              'The aborted attempt has no ledger entry. Retry the entire transfer after the survivor commits.',
            )}
          </p>
        )}
      </>
    )
  }
  return (
    <>
      <p className="balances">{msg(f.state)}</p>
      {id === 'sqlite-wal' && f.title === 'SQLITE_BUSY_SNAPSHOT 517' && (
        <p>
          {hindiEnabled()
            ? 'A को अब भी पुरानी गिनती दिख रही है। इसलिए SQLite ने बदलाव रोक दिया।'
            : 'A still sees an older stock count, so SQLite stopped the write.'}
        </p>
      )}
      {id === 'sqlite-wal' && f.title === 'SQLITE_BUSY 5' && (
        <p>
          {hindiEnabled()
            ? 'A अभी लिख रहा है। B को लिखने के लिए A का लॉक छूटने तक इंतज़ार करना होगा।'
            : 'A is still writing. B must wait for A to release the write lock.'}
        </p>
      )}
      {id === 'delivery' ? (
        <p>
          {prefix.some((row) => row?.title.includes('Reply lost'))
            ? msg(
                'Client status unknown until a receipt returns. The store keeps every committed change.',
              )
            : msg('One tick per event. Only the selected fault interrupts delivery.')}
        </p>
      ) : (
        <div className="accounts">
          {['A', 'B'].map((name) => (
            <div key={name}>
              <Actor name={name} />
              <span>
                {prefix
                  .filter((x) => x?.title.startsWith(name + ' reads'))
                  .map((x) => x.title.slice(8))
                  .join(' → ') || msg('No reads yet')}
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
                  ? msg('Retry with new ID')
                  : story === 'Worker'
                    ? msg('Redeliver without deduplication')
                    : msg('Allow local writes'),
              Repair:
                story === 'Reply'
                  ? msg('Retry R17')
                  : story === 'Worker'
                    ? msg('Deduplicate on restart')
                    : msg('Require authority'),
              Control: msg('Remove fault'),
              Conflict: msg('Change R17 payload'),
              'Before commit': msg('Crash before commit'),
            }[label]
          }
        </button>
      ))}
    </div>
  )
}
