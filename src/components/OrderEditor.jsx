import { hindiEnabled, msg } from '../locale.js'
import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ArrowLeftRight, ChevronDown, PencilLine, Undo2 } from 'lucide-react'
import { ORDERS, swapOrder } from '../engine/index.js'
import { actionAt, buyers } from '../lessons/ticket.js'
import { Buyer } from './Art.jsx'
import { Dialog } from './Shared.jsx'

function Composer({ apply, close }) {
  const [draft, setDraft] = useState('')
  return (
    <Dialog title={msg('Build an order')} onDismiss={close}>
      <p>
        {msg(
          'Choose each buyer twice. Their first turn checks stock and their second finishes checkout.',
        )}
      </p>
      <div className="draft" aria-live="polite">
        {[0, 1, 2, 3].map((i) => (
          <div key={i}>
            {draft[i] ? (
              <>
                <Buyer id={draft[i]} />
                {actionAt(draft, i)}
              </>
            ) : (
              <span>
                {msg('Turn')} {i + 1}
              </span>
            )}
          </div>
        ))}
      </div>
      <div className="draft-controls">
        {buyers.map((id) => (
          <button
            className="btn outline"
            key={id}
            disabled={draft.split(id).length > 2}
            onClick={() => setDraft(draft + id)}
          >
            <Buyer id={id} />
            {msg('Buyer')} {id}
          </button>
        ))}
      </div>
      <div className="flex">
        <button
          className="btn subtle"
          disabled={!draft.length}
          onClick={() => setDraft(draft.slice(0, -1))}
        >
          <Undo2 />
          {msg('Undo')}
        </button>
        <button className="btn subtle" disabled={!draft.length} onClick={() => setDraft('')}>
          {msg('Clear')}
        </button>
      </div>
      <hr />
      <div className="between">
        <button className="btn subtle" onClick={close}>
          {msg('Cancel')}
        </button>
        <button className="btn primary" disabled={draft.length !== 4} onClick={() => apply(draft)}>
          {msg('Use order')}
        </button>
      </div>
    </Dialog>
  )
}

export function OrderEditor({ state, act }) {
  const { order } = state
  const [show, setShow] = useState(false)
  const sequence = useRef(null)
  const rects = useRef(new Map())
  const trigger = useRef(null)
  useEffect(() => {
    function closeEditor() {
      setShow(false)
    }
    window.addEventListener('popstate', closeEditor)
    return () => window.removeEventListener('popstate', closeEditor)
  }, [])
  useLayoutEffect(() => {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const nodes = sequence.current.querySelectorAll('[data-action]')
    const animations = []
    for (const node of nodes) {
      const key = node.dataset.action
      const x = node.offsetLeft
      const prev = rects.current.get(key)
      if (!reduce && node.animate && prev != null && prev !== x) {
        animations.push(
          node.animate([{ transform: `translateX(${prev - x}px)` }, { transform: 'translateX(0)' }], {
            duration: 290,
            easing: 'cubic-bezier(.2,.7,.3,1)',
          }),
        )
      }
      rects.current.set(key, x)
    }
    return () => animations.forEach((animation) => animation.cancel())
  }, [order])
  function change(next) {
    act('order', { order: next })
  }
  function close() {
    setShow(false)
    trigger.current?.focus()
  }
  return (
    <section className="editor" aria-labelledby="order-title">
      <div className="between order-title-row">
        <h2 id="order-title">{msg('Request order')}</h2>
        <div className="flex order-tools">
          <label className="select">
            <select
              aria-label={msg('Select order')}
              value={order}
              onChange={(e) => change(e.target.value)}
            >
              {ORDERS.map((o) => (
                <option key={o}>{o}</option>
              ))}
            </select>
            <ChevronDown />
          </label>
          <button
            ref={trigger}
            className="btn subtle"
            aria-label={msg('Build an order')}
            onClick={() => {
              act('pause')
              setShow(true)
            }}
          >
            <PencilLine />
            <span>
              {hindiEnabled() ? (
                msg('Build an order')
              ) : (
                <>
                  Build<span className="long"> an order</span>
                </>
              )}
            </span>
          </button>
        </div>
      </div>
      <p>{msg('Each buyer checks stock on their first turn and finishes checkout on their second.')}</p>
      <div className="sequence" ref={sequence}>
        {[...order].map((id, i) => {
          const action = actionAt(order, i)
          const disabled = order[i + 1] === id
          const label = msg(`Swap steps ${i + 1} and ${i + 2}`)
          const reason = msg(`Buyer ${id} must check before finishing.`)
          return (
            <Fragment key={i}>
              <div
                className={`token ${id}`}
                data-action={id + action}
                role="group"
                aria-label={`${msg('Turn ')}${i + 1}, ${id} ${action}`}
              >
                <Buyer id={id} />
                <span>{action}</span>
              </div>
              {i < 3 && (
                <button
                  type="button"
                  className="swap"
                  aria-label={label}
                  aria-disabled={disabled}
                  aria-description={disabled ? reason : undefined}
                  title={disabled ? reason : label}
                  onClick={() => {
                    if (!disabled) change(swapOrder(order, i))
                  }}
                >
                  <ArrowLeftRight />
                </button>
              )}
            </Fragment>
          )
        })}
      </div>
      {show && (
        <Composer
          apply={(next) => {
            change(next)
            close()
          }}
          close={close}
        />
      )}
    </section>
  )
}
