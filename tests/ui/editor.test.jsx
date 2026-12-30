import { readFileSync } from 'node:fs'
import { useReducer } from 'react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { OrderEditor } from '../../src/components/OrderEditor.jsx'
import { Timeline } from '../../src/components/Timeline.jsx'
import { initialState, reducer } from '../../src/app/player.js'
import { DEFAULT_STATE, getRun, parseRecording, firstDifference } from '../../src/engine/index.js'

const db = parseRecording(readFileSync('public/traces/last-ticket-v1.json', 'utf8'))

// Use the actual player reducer and database selectors, but advance manually.
// Timer and navigation behaviour belong to the full browser suite.
function Harness({ initial }) {
  const [state, dispatch] = useReducer(reducer, { ...DEFAULT_STATE, ...initial }, initialState)
  const act = (type, options) => dispatch({ type, ...options })
  const run = getRun(db, state.mode, state.order)
  const difference = firstDifference(getRun(db, 'plain', state.order), run, state.step)
  return (
    <>
      <OrderEditor state={state} act={act} />
      <Timeline run={run} state={state} act={act} difference={difference} />
    </>
  )
}

function start(initial = {}) {
  const user = userEvent.setup()
  render(<Harness initial={initial} />)
  return user
}

const button = (name) => screen.getByRole('button', { name })
const orderPicker = () => screen.getByRole('combobox', { name: 'Select order' })
const status = () => screen.getByRole('status').textContent

async function press(user, name, key = '{Enter}') {
  button(name).focus()
  await user.keyboard(key)
}

// jsdom 27 does not implement HTMLDialogElement's modal methods. Leave native
// support untouched in test environments that already provide it.
const dialog = HTMLDialogElement.prototype
const needsDialog = !dialog.showModal

beforeEach(() => {
  if (needsDialog) {
    dialog.showModal = function () {
      this.open = true
    }
    dialog.close = function () {
      this.open = false
    }
  }
})

afterEach(() => {
  cleanup()
  if (needsDialog) {
    delete dialog.showModal
    delete dialog.close
  }
  vi.restoreAllMocks()
})

it('tab order explains illegal swaps and preserves keyboard focus on legal swaps', async () => {
  const user = start({ step: 4 })
  await user.tab()
  expect(document.activeElement).toBe(orderPicker())
  await user.tab()
  expect(document.activeElement).toBe(button('Build an order'))
  await user.tab()
  const disabled = button('Swap steps 1 and 2')
  expect(document.activeElement).toBe(disabled)
  expect(disabled.getAttribute('aria-disabled')).toBe('true')
  expect(disabled.getAttribute('aria-description')).toMatch(/check before finishing/i)
  await user.keyboard('{Enter}')
  expect(orderPicker().value).toBe('AABB')
  expect(status()).toContain('Turn 4 of 4')
  await user.tab()
  const middle = button('Swap steps 2 and 3')
  expect(document.activeElement).toBe(middle)
  await user.keyboard(' ')
  expect(orderPicker().value).toBe('ABAB')
  expect(document.activeElement).toBe(middle)
  expect(status()).toContain('Turn 1 of 4')
  expect(status()).toContain('0 booked')
  expect(button('Play changed order')).toBeTruthy()
  await press(user, 'Swap steps 1 and 2')
  expect(orderPicker().value).toBe('BAAB')
  expect(status()).toContain('Turn 0 of 4')
  await press(user, 'Swap steps 3 and 4')
  expect(orderPicker().value).toBe('BABA')
})

it('keyboard editing enforces two requests per buyer, supports undo and clear, then commits a complete draft', async () => {
  const user = start()
  await press(user, 'Build an order')
  const modal = within(screen.getByRole('dialog', { name: 'Build an order' }))
  const pickA = /Buyer A$/
  const pickB = /Buyer B$/
  expect(modal.getByRole('button', { name: 'Use order' }).disabled).toBe(true)
  expect(button('Undo').disabled).toBe(true)
  await press(user, pickA)
  await press(user, pickA, ' ')
  expect(button(pickA).disabled).toBe(true)
  expect(button(pickB).disabled).toBe(false)
  expect(button('Use order').disabled).toBe(true)
  await press(user, 'Undo')
  expect(button(pickA).disabled).toBe(false)
  await press(user, 'Clear')
  expect(button('Clear').disabled).toBe(true)
  for (const buyer of [pickA, pickB, pickB, pickA]) await press(user, buyer)
  expect(button(pickA).disabled).toBe(true)
  expect(button(pickB).disabled).toBe(true)
  expect(button('Use order').disabled).toBe(false)
  await press(user, 'Use order')
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(orderPicker().value).toBe('ABBA')
  expect(document.activeElement).toBe(button('Build an order'))
})

it('cancelling a draft keeps the order, strategy and queued turn unchanged', async () => {
  const user = start({ order: 'ABBA', mode: 'lock', step: 3 })
  const before = status()
  await press(user, 'Build an order')
  await press(user, /Buyer B$/)
  await press(user, 'Cancel')
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(orderPicker().value).toBe('ABBA')
  expect(status()).toBe(before)
  expect(button('Row lock').getAttribute('aria-pressed')).toBe('true')
  expect(document.activeElement).toBe(button('Build an order'))
})

it('offers all six presets and hides future events while stepping backwards', async () => {
  const user = start()
  expect(screen.getAllByRole('option').map((el) => el.textContent)).toEqual([
    'AABB',
    'ABAB',
    'ABBA',
    'BAAB',
    'BABA',
    'BBAA',
  ])
  await user.selectOptions(orderPicker(), 'ABAB')
  expect(screen.getAllByText('Check stock')).toHaveLength(2)
  expect(screen.getAllByText('Finish checkout')).toHaveLength(2)
  expect(screen.queryByText('Read 1 left')).toBeNull()
  await press(user, 'Back')
  expect(status()).toContain('Turn 0 of 4')
  await press(user, 'Next')
  expect(screen.getAllByText('Read 1 left')).toHaveLength(1)
  await user.keyboard(' ')
  expect(screen.getAllByText('Read 1 left')).toHaveLength(2)
  await press(user, 'Run to end')
  expect(status()).toContain('2 booked')
  expect(button('Next').getAttribute('aria-disabled')).toBe('true')
  await press(user, 'Next')
  expect(status()).toContain('2 booked')
  await press(user, 'Go to turn 1 A check')
  expect(button('Go to turn 1 A check').getAttribute('aria-current')).toBe('step')
  expect(status()).toContain('0 booked')
  expect(screen.getAllByText('Read 1 left')).toHaveLength(1)
  expect(screen.getAllByText('Finish checkout')).toHaveLength(2)
  await press(user, 'Start over')
  expect(orderPicker().value).toBe('AABB')
  expect(status()).toContain('Turn 0 of 4')
})

it('announces all three effects of a lock release in order and updates the same turn under each repair', async () => {
  const user = start({ order: 'ABBA', mode: 'lock', step: 2 })
  expect(screen.getByText('Waiting for A')).toBeTruthy()
  expect(screen.queryByText('Finish queued')).toBeNull()
  await press(user, 'Next')
  expect(screen.getByText('Finish queued')).toBeTruthy()
  expect(status()).toContain('0 booked')
  await user.keyboard('{Enter}')
  expect(status()).toMatch(/A committed.*B resumed.*B saw zero.*1 booked/)
  expect(screen.getByText('Read 0 on resume')).toBeTruthy()
  await press(user, 'Guarded write', ' ')
  expect(status()).toMatch(/Turn 4 of 4.*A received no booking.*1 booked/)
  expect(screen.queryByText('Waiting for A')).toBeNull()
  expect(screen.getByText('No row changed')).toBeTruthy()
  await press(user, 'Plain read')
  expect(status()).toContain('2 booked')
  await press(user, 'Replay')
  expect(status()).toContain('Turn 0 of 4')
  expect(document.activeElement).toBe(button('Pause'))
  await user.keyboard(' ')
  expect(document.activeElement).toBe(button('Play'))
  await user.keyboard('{Enter}')
  await press(user, 'Row lock')
  expect(button('Play')).toBeTruthy()
})
