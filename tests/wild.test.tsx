import { expect, test } from 'claude-code/testing'

import { deskShapes, effectShapes, older } from '../hooks/effects'
import type { Effect } from '../hooks/effects'
import type { Shape } from '../hooks/pixels'
import { comet, crumbs, CRUMBLING, dizzy, matrix, paper, shootingStar } from '../hooks/wild'

const CELL = {
  plugin: 'pixo-buddy',
  component: 'BesidePrompt',
  requestId: 'beside',
  surface: 'desktop',
  props: { maxColumns: 20, floatRows: 20, floatColumns: 143, isWorking: false, view: {} },
} as const
const END = { answer: 'ok', durationMs: 1, isAborted: false, turnId: 't', reason: 'answer' } as const

const isSound = (all: readonly Shape[]) =>
  all.every(one => [one.x, one.y, one.w, one.h].every(Number.isFinite) && one.w > 0 && one.h > 0 && /^#([0-9a-f]{6}|[0-9a-f]{8})$/.test(one.color))
const boxesOf = async (ui: any): Promise<any[]> => (await ui.findAll({ type: 'Box', in: 'buddy' })).map((one: any) => one.props)
const count = async (ui: any, color: RegExp) => (await boxesOf(ui)).filter(one => color.test(String(one.backgroundColor))).length

test('rings, flowers and foam are sound all their life, and end', () => {
  for (const [kind, side] of [['boom', undefined], ['flowers', undefined], ['foam', 'left'], ['foam', 'right']] as const) {
    let all: Effect[] = [{ kind, x: 60, y: 19.9, power: 1, seed: 7, age: 0, ...(side === undefined ? {} : { side }) }]
    let most = 0
    let steps = 0
    while (all.length > 0 && steps < 1000) {
      const { behind, front } = effectShapes(all, 0.4)
      if (!isSound([...behind, ...front])) throw new Error(`${kind} at ${steps}`)
      most = Math.max(most, behind.length + front.length)
      all = older(all)
      steps += 1
    }
    expect(steps < 200 && most > 15 && most < 120).toBe(true)
  }
})

test('only a very hard hit explodes', () => {
  const parts = (power: number) => effectShapes([{ kind: 'hit', x: 60, y: 19.9, power, seed: 7, age: 4 }], 0).behind.length
  expect(parts(1.5) - parts(1.3) >= 25).toBe(true)
})

test('it burns only when it is fast', () => {
  expect(comet(60, 10, 1, 0.4, 5)).toHaveLength(0)
  for (let age = 0; age < 40; age += 0.7) {
    const tail = comet(60, 10, 3, 0, age)
    // Behind it, not before it.
    expect(isSound(tail) && tail.length > 10 && tail.length <= 63 && tail.every(one => one.x + one.w < 59)).toBe(true)
  }
})

test('sparkles, spirals, sheets, signs and shooting stars are sound', () => {
  for (let i = 0; i < 400; i += 1) {
    const lost = Array.from({ length: 16 }, (_, n) => ({ x: 60, y: 10, age: (i + n) % CRUMBLING, seed: i + n }))
    expect(isSound([...crumbs(lost, 0.4), ...dizzy(60, 10, i * 0.7, 200 - i / 2), ...paper(i * 0.7), ...matrix(i * 0.7), ...shootingStar(60, 19, i * 0.7)])).toBe(true)
  }
  const isSeen = Array.from({ length: 500 }, (_, i) => shootingStar(60, 19, i).length > 0)
  // Now and then only.
  expect(isSeen.filter(Boolean).length > 20 && isSeen.filter(Boolean).length < 130).toBe(true)
})

test('each screen has its own: signs rain as commands run, sheets fly as it reads', () => {
  const parts = (activity: 'run' | 'test' | 'read' | 'web') => {
    const { behind, front } = deskShapes(40, activity, false, true)

    return behind.length + front.length
  }
  expect(parts('run') > parts('test') + 15 && parts('read') > parts('web') + 5).toBe(true)
})

test('set down softly there are flowers, and shaken wildly its head goes round', { timeoutMs: 30000 }, async $ => {
  const ui = await $.ui.mount(CELL)
  const spirals = () => count(ui, /^#(c79bff|8fd3ff)[0-9a-f]{2}$/)
  await ui.advance(100)
  await ui.pointer({ type: 'down', x: 114, y: 18, in: 'buddy', button: 'left' })
  await ui.advance(100)
  await ui.pointer({ type: 'up', x: 114, y: 18, in: 'buddy', button: 'left' })
  await ui.advance(2000)
  expect((await count(ui, /^#4aa35a/)) >= 5).toBe(true)
  expect(await spirals()).toBe(0)
  await ui.advance(6000)
  expect(await count(ui, /^#4aa35a/)).toBe(0)

  const body = (await boxesOf(ui)).filter(one => one.backgroundColor === '#8a7bd8')
  const x = Math.min(...body.map(one => one.left)) + 5
  await ui.pointer({ type: 'down', x, y: 18, in: 'buddy', button: 'left' })
  let lost = 0
  for (let i = 0; i < 90; i += 1) {
    await ui.pointer({ type: 'move', x: x + (Math.floor(i / 12) % 2 === 0 ? 9 : -9), y: 12, in: 'buddy', button: 'left' })
    await ui.advance(25)
    lost = Math.max(lost, await count(ui, /^#(ffe680|ffc46b)/))
  }
  expect(lost > 5).toBe(true)
  await ui.pointer({ type: 'up', x, y: 12, in: 'buddy', button: 'left' })
  let most = 0
  for (let i = 0; i < 40; i += 1) {
    await ui.advance(100)
    most = Math.max(most, await spirals())
  }
  expect(most > 6).toBe(true)
  await ui.advance(12_000)
  expect(await spirals()).toBe(0)
  await ui.unmount()
})

test('when long work is done it puts its keys out, and no part of that is dropped', { timeoutMs: 30000 }, async ($, on) => {
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('turn.complete', () => ({ text: '' }))
  const ui = await $.ui.mount(CELL)
  await $.turn.start({ text: 'go', turnId: 't' } as never)
  await ui.advance(66_000)
  await $.turn.complete(END)
  let most = 0
  for (let i = 0; i < 22; i += 1) {
    await ui.advance(100)
    // The extinguisher stays in its hand all the while.
    expect((await count(ui, /^#d9443f/)) >= 1).toBe(true)
    most = Math.max(most, (await boxesOf(ui)).length)
  }
  expect(most < 420).toBe(true)
  await ui.unmount()
})

test('sent to sleep it stays asleep until it is woken, and gets up for work', { timeoutMs: 30000 }, async ($, on) => {
  on('command.run', () => ({ text: '' }) as never)
  on('prompt.edit', (_, e) => e as never)
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('turn.complete', () => ({ text: '' }))
  const ui = await $.ui.mount(CELL)
  const run = (args: string) => ($.command as any).run({ command: 'pixo', args })
  const fireflies = async () => {
    let most = 0
    for (let i = 0; i < 40; i += 1) {
      await ui.advance(100)
      most = Math.max(most, await count(ui, /^#f6ffc2/))
    }

    return most
  }
  expect((await run('sleep')).text).toContain('Good night')
  expect((await fireflies()) > 0).toBe(true)
  // Far longer than any nap, and with the mouse on it.
  await ui.advance(120_000)
  await ui.pointer({ type: 'move', x: 114, y: 18, in: 'buddy' })
  expect((await fireflies()) > 0).toBe(true)

  await $.turn.start({ text: 'go', turnId: 't' } as never)
  await ui.advance(2500)
  expect(await fireflies()).toBe(0)
  await $.turn.complete(END)
  await ui.advance(6000)
  expect((await fireflies()) > 0).toBe(true)

  expect((await run('wake')).text).toContain('Good morning')
  await ui.advance(300)
  expect(await count(ui, /^#f6ffc2/)).toBe(0)

  // Picked up it is awake too, and stays so.
  await run('sleep')
  await ui.advance(3000)
  const body = (await boxesOf(ui)).filter(one => one.backgroundColor === '#8a7bd8')
  const x = Math.min(...body.map(one => one.left)) + 5
  await ui.pointer({ type: 'down', x, y: 18, in: 'buddy', button: 'left' })
  await ui.advance(100)
  await ui.pointer({ type: 'up', x, y: 18, in: 'buddy', button: 'left' })
  await ui.advance(1500)
  expect(await count(ui, /^#f6ffc2/)).toBe(0)
  await run('off')
  expect((await run('sleep')).text).toContain('off')
  await ui.unmount()
})
