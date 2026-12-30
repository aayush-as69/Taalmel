import { useCallback, useEffect, useLayoutEffect, useReducer } from 'react'
import { parseReplay, replayPath } from '../engine/index.js'
import { initialState, reducer } from './player.js'

export function browserLocation(state) {
  const path = replayPath(state)
  return location.protocol === 'file:' ? location.pathname + '?' + path.split('?')[1] : path
}

export default function usePlayer(start) {
  const [state, dispatch] = useReducer(reducer, start, (entry) => {
    const initial = initialState(entry?.selection ?? parseReplay(location.href))
    return entry?.autoplay ? reducer(initial, { type: 'toggle' }) : initial
  })
  const act = useCallback((type, props = {}) => dispatch({ type, ...props }), [])
  const { playing, generation } = state
  useEffect(() => {
    if (!playing) return
    const timer = setTimeout(() => act('tick', { generation }), 1150)
    return () => clearTimeout(timer)
  }, [playing, generation, act])
  useLayoutEffect(() => {
    if (state.history === 'none') return
    const to = browserLocation(state)
    if (to === location.pathname + location.search) return
    try {
      history[state.history + 'State'](null, '', to)
    } catch {
      /* File viewers may disallow history. */
    }
  }, [state])
  useEffect(() => {
    const restore = () => act('restore', { location: parseReplay(location.href) })
    const pause = () => {
      if (document.hidden) act('pause')
    }
    window.addEventListener('popstate', restore)
    document.addEventListener('visibilitychange', pause)
    return () => {
      window.removeEventListener('popstate', restore)
      document.removeEventListener('visibilitychange', pause)
    }
  }, [act])
  return [state, act]
}
