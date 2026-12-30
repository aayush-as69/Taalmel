import { commonPrefix, DEFAULT_STATE } from '../engine/index.js'

export function initialState(location) {
  return {
    ...DEFAULT_STATE,
    ...location,
    playing: false,
    branch: false,
    prediction: null,
    attempted: location.step === 4,
    history: 'none',
    generation: 0,
  }
}
function move(state, changes, history = 'replace') {
  const next = {
    ...state,
    playing: false,
    error: null,
    history,
    generation: state.generation + 1,
    ...changes,
  }
  return { ...next, attempted: next.attempted || next.step === 4 }
}
export function reducer(state, action) {
  switch (action.type) {
    case 'reset':
      return { ...initialState(DEFAULT_STATE), generation: state.generation + 1, history: 'push' }
    case 'restore':
      return { ...initialState(action.location), generation: state.generation + 1 }
    case 'pause':
      return state.playing ? move(state, {}) : state
    case 'toggle':
      if (state.playing) return move(state, {})
      return move(state, { playing: true, step: state.step === 4 ? 0 : state.step, branch: false })
    case 'tick':
      if (!state.playing || action.generation !== state.generation) return state
      return move(state, { step: state.step + 1, playing: state.step + 1 < 4, branch: false })
    case 'seek':
      return move(state, { step: Math.max(0, Math.min(4, action.step)), branch: false })
    case 'order': {
      if (action.order === state.order) return state
      const step = Math.min(state.step, commonPrefix(state.order, action.order))
      return move(state, { order: action.order, step, branch: true, prediction: null }, 'push')
    }
    case 'mode':
      return action.mode === state.mode
        ? state
        : move(state, { mode: action.mode, prediction: null }, 'push')
    case 'open':
      return move(
        state,
        {
          order: action.order,
          mode: action.mode,
          step: action.step ?? 4,
          prediction: null,
          branch: false,
        },
        'push',
      )
    case 'predict':
      return {
        ...state,
        prediction: action.value === state.prediction ? null : action.value,
        history: 'none',
      }
    default:
      return state
  }
}
