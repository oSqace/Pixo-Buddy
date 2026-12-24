import { expect, test } from 'claude-code/testing'

import { building, BUILT, WAITING } from '../hooks/build'
import { shapesOf } from '../hooks/scene'
import { working } from '../hooks/work'

const CELL = {
  plugin: 'pixo-buddy',
  component: 'BesidePrompt',
  requestId: 'beside',
  surface: 'desktop',
  props: { maxColumns: 20, floatRows: 14, floatColumns: 143, isWorking: false, view: {} },
} as const
const END = { answer: 'ok', durationMs: 1, isAborted: false, turnId: 't', reason: 'answer' } as const

test('for a second there is no desk, then it is up in two to three', () => {
  expect(WAITING * 0.15 > 0.9 && WAITING * 0.15 < 1.2).toBe(true)
  expect((BUILT - WAITING) * 0.15 >= 2 && (BUILT - WAITING) * 0.15 <= 3).toBe(true)
  for (const isRight of [false, true]) {
    for (let at = 0; at <= BUILT; at += 0.1) {
      const view = building(at, isRight)
      if (at <= WAITING) expect(view.behind.length + view.front.length).toBe(0)
      const all = shapesOf(view, 80, 14)
      expect(all.every(one => [one.x, one.y, one.w, one.h].every(Number.isFinite) && one.w > 0 && one.h > 0 && /^#([0-9a-f]{6}|[0-9a-f]{8})$/.test(one.color))).toBe(true)
      expect(all.length < 120).toBe(true)
    }
    // As it ends all is where it will be at work.
    const last = building(BUILT - 0.01, isRight)
    const next = working(BUILT, 'code', isRight)
    for (const color of ['#6b6f78', '#8a5a3a', '#d9443f']) {
      const spots = (all: { x: number; y: number; w: number; color: string }[]) => all.filter(one => one.color === color).map(one => [one.x, one.y, one.w].map(n => Math.round(n * 10)).join(' ')).sort()
      expect(spots([...last.behind, ...last.front])).toEqual(spots([...next.behind, ...next.front]))
    }
  }
})

test('short work brings no desk and no fireworks, longer work does', { timeoutMs: 20000 }, async ($, on) => {
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('turn.complete', () => ({ text: '' }))
  const ui: any = await $.ui.mount(CELL)
  const colors = async (): Promise<string[]> => (await ui.findAll({ type: 'Box', in: 'buddy' })).map((one: any) => String(one.props.backgroundColor))
  const hasDesk = async () => (await colors()).some(one => one.startsWith('#8a5a3a') || one.startsWith('#6b6f78'))
  await ui.advance(300)
  await $.turn.start({ text: 'go', turnId: 't' } as never)
  for (let i = 0; i < 9; i += 1) {
    await ui.advance(100)
    expect(await hasDesk()).toBe(false)
  }
  await $.turn.complete(END)
  for (let i = 0; i < 10; i += 1) {
    await ui.advance(100)
    expect(await hasDesk()).toBe(false)
  }

  await $.turn.start({ text: 'go', turnId: 't' } as never)
  await ui.advance(1600)
  expect(await hasDesk()).toBe(true)
  // It moves nearly all the while it builds.
  let before = ''
  let still = 0
  for (let i = 0; i < 40; i += 1) {
    await ui.advance(32)
    const now = JSON.stringify((await ui.findAll({ type: 'Box', in: 'buddy' })).map((one: any) => one.props))
    if (now === before) still += 1
    before = now
  }
  if (still > 12) throw new Error('still in ' + still + ' of 40 pictures')
  // The keys are hit only when all of it stands.
  await ui.advance(1500)
  expect((await colors()).includes('#5a4ca3')).toBe(true)
  await ui.unmount()
})
