import { expect, test } from 'claude-code/testing'

import { BUBBLE } from '../hooks/idle'
import { FUR } from '../hooks/pixels'

const PROPS = { maxColumns: 20, floatRows: 20, floatColumns: 143, isWorking: false, view: {} }
const CELL = {
  plugin: 'pixo-buddy',
  component: 'BesidePrompt',
  requestId: 'beside',
  surface: 'desktop',
  props: PROPS,
} as const
const GUTTER = 21.5
const WIDTH = 100 + GUTTER // the bar's right end in the region, which is the whole pane
const END = { answer: 'ok', durationMs: 1, isAborted: false, turnId: 't', reason: 'answer' } as const

const boxesOf = async (ui: any): Promise<any[]> => ui.findAll({ type: 'Box', in: 'buddy' })
/** All but the snow of December. */
const count = async (ui: any) => (await boxesOf(ui)).filter(one => !String(one.props.backgroundColor).startsWith('#e6f1fa')).length
const picture = async (ui: any) => JSON.stringify(await ui.drawn({ in: 'buddy' }))
const isAsleep = async (ui: any) => (await boxesOf(ui)).some(one => one.props.backgroundColor === BUBBLE)
/** Its body, in one piece or, while it jiggles, in slices: the lowest stays where its feet are. */
const bodyAt = async (ui: any): Promise<number> => {
  const parts = (await boxesOf(ui)).map(one => one.props).filter(one => one.backgroundColor === FUR && one.width > 4 && one.width < 12)
  const low = parts.reduce((best, one) => (one.top > best.top ? one : best))

  return low.left + low.width / 2 - 4
}

test('it walks far along the bar and naps', { timeoutMs: 30000 }, async $ => {
  const ui = await $.ui.mount(CELL)
  expect(await bodyAt(ui)).toBe(WIDTH - 11)
  let naps = 0
  let left = WIDTH
  // Ten minutes: chance would have to be very odd for it to do neither.
  for (let i = 0; i < 600; i += 1) {
    await ui.advance(1000)
    left = Math.min(left, await bodyAt(ui))
    if (await isAsleep(ui)) naps += 1
  }
  expect(left < 20 + GUTTER).toBe(true)
  expect(naps > 0).toBe(true)
  await ui.unmount()
})

test('the mouse, typing and work wake it', async ($, on) => {
  on('prompt.edit', (_, e) => ({ text: e.text, cursor: e.cursor }))
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('turn.complete', () => ({ text: '' }))
  const wakers = [
    (ui: any) => ui.pointer({ type: 'move', x: Math.floor(WIDTH) - 7, y: 18, in: 'buddy' }),
    () => ($.prompt as any).edit({ text: '', cursor: 0, start: 0, end: 0, inputText: 'a', origin: { kind: 'person' } }),
    async (ui: any) => {
      await $.turn.start({ text: 'go', turnId: 't' } as never)
      await ui.advance(50)
      await $.turn.complete(END)
    },
  ]
  for (const waker of wakers) {
    const ui = await $.ui.mount(CELL)
    // It falls asleep behind another window.
    await ui.setWindowFocused(false)
    await ui.advance(90_000)
    await ui.setWindowFocused(true)
    expect(await isAsleep(ui)).toBe(true)
    await waker(ui)
    await ui.advance(150)
    expect(await isAsleep(ui)).toBe(false)
    await ui.unmount()
  }
})

test('it types where it stands, from the start of a turn to its end', async ($, on) => {
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('turn.complete', () => ({ text: '' }))
  on('tool.call', () => ({ result: 'ok', isError: false, text: 'ok' }) as never)
  const ui = await $.ui.mount(CELL)
  const calm = await count(ui)
  for (let i = 0; i < 2400 && (await bodyAt(ui)) > 8 + GUTTER; i += 1) await ui.advance(500)
  const place = await bodyAt(ui)
  await $.turn.start({ text: 'go', turnId: 't' } as never)
  await ui.advance(4000)
  expect((await count(ui)) > calm + 20).toBe(true)
  expect(Math.abs((await bodyAt(ui)) - place) < 1.1).toBe(true)

  // Long work neither tires it nor stops behind another window, and it stays where it began.
  await ui.setWindowFocused(false)
  await ui.advance(90_000)
  const before = await picture(ui)
  await ui.advance(300)
  expect((await picture(ui)) === before).toBe(false)
  expect(Math.abs((await bodyAt(ui)) - place) < 1.1).toBe(true)
  // The table stands to its right there.
  const table = (await boxesOf(ui)).find(one => Math.abs(one.props.width - 25.4) < 0.01)
  expect(table !== undefined && table.props.left > place - 3).toBe(true)
  await ui.setWindowFocused(true)

  expect((await $.tool.call({ tool: 'Bash', command: 'true' })).text).toBe('ok')
  await $.turn.complete(END)
  // Its desk is folded up by then.
  await ui.advance(1200)
  // All but the confetti, which is not quite opaque.
  expect((await boxesOf(ui)).filter(one => !/^#[0-9a-f]{8}$/.test(String(one.props.backgroundColor)))).toHaveLength(calm)
  await ui.unmount()
})

test('a right click does nothing', async $ => {
  const ui = await $.ui.mount(CELL)
  const calm = await count(ui)
  for (const button of ['middle', 'right'] as const) {
    await ui.pointer({ type: 'down', x: Math.floor(WIDTH) - 7, y: 18, button, in: 'buddy' })
    await ui.advance(600)
    expect(await count(ui)).toBe(calm)
  }
  await ui.unmount()
})

test('a narrow pane and a terminal hold it too', async $ => {
  for (const [surface, floatColumns, maxColumns] of [
    ['desktop', 45, 0],
    ['terminal', 80, 20],
  ] as const) {
    const ui = await $.ui.mount({ ...CELL, surface, props: { ...PROPS, floatColumns, maxColumns } })
    const width = surface === 'terminal' ? 80 : 45
    const seen = new Set<number>()
    for (let i = 0; i < 300; i += 1) {
      await ui.advance(1000)
      for (const one of await boxesOf(ui)) {
        const { left = 0 } = one.props
        if (left < 0 || left >= width) throw new Error(`outside at ${left}`)
        seen.add(Math.round(left))
      }
    }
    expect(seen.size > 15).toBe(true)
    await ui.unmount()
  }
})
