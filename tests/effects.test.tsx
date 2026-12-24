import { expect, test } from 'claude-code/testing'

import { deskShapes, effectShapes, idleShapes, older, wind } from '../hooks/effects'
import type { Effect } from '../hooks/effects'
import { DANCE, trickAt } from '../hooks/idle'
import type { Plan } from '../hooks/idle'
import type { Shape } from '../hooks/pixels'
import { dust } from '../hooks/scene'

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
const shapesAt = (effect: Effect, share = 0) => {
  const { behind, front } = effectShapes([effect], share)

  return [...behind, ...front]
}
const base = { x: 60, y: 19.9, power: 1.5, seed: 7, age: 0 }

test('the dust of a hit flies to both sides and fades', () => {
  const early = dust(40, 13.9, 1, 0.1)
  const late = dust(40, 13.9, 1, 0.9)
  expect(early.length > 30).toBe(true)
  // A soft hit raises less.
  expect(dust(40, 13.9, 0.5, 0.1).length < early.length).toBe(true)
  expect(Math.min(...late.map(one => one.x)) < Math.min(...early.map(one => one.x))).toBe(true)
  expect(late[0]!.color < early[0]!.color).toBe(true)
})

test('every effect is drawn soundly all its life, and ends', () => {
  for (const one of [{ kind: 'hit' }, { kind: 'spark', side: 'left' }, { kind: 'spark', side: 'right' }, { kind: 'spark', side: 'ceiling' }, { kind: 'heart' }, { kind: 'confetti' }] as const) {
    let all: Effect[] = [{ ...base, ...one }]
    let steps = 0
    let most = 0
    while (all.length > 0 && steps < 1000) {
      const shapes = shapesAt(all[0]!, 0.7)
      if (!isSound(shapes)) throw new Error(`${one.kind} at ${steps}`)
      most = Math.max(most, shapes.length)
      all = older(all)
      steps += 1
    }
    expect(steps < 200 && most > 3 && most < 250).toBe(true)
  }
})

test('only a hard hit cracks the ground and sends a ring', () => {
  const many = (power: number) => effectShapes([{ ...base, kind: 'hit', power, age: 6 }], 0).behind.length - dust(60, 19.9, power, 6 / 32, 7).length
  expect(many(0.6)).toBe(0)
  expect(many(1)).toBe(25)
  expect(many(1.5) > 40).toBe(true)
})

test('sparks fly away from the side it hits', () => {
  const at = (side: 'left' | 'right' | 'ceiling') => shapesAt({ ...base, kind: 'spark', side, age: 10 })
  expect(at('left').every(one => one.x > 60)).toBe(true)
  expect(at('right').every(one => one.x < 60)).toBe(true)
  expect(at('ceiling').every(one => one.y > 19.9)).toBe(true)
})

test('the wind blows only when it is fast, and trails behind it', () => {
  expect(wind(50, 10, 0.3, 0.1, 0)).toHaveLength(0)
  expect(wind(50, 10, 3, 0, 5).every(one => one.x + one.w < 48)).toBe(true)
  expect(wind(50, 10, -3, 0, 5).every(one => one.x > 52)).toBe(true)
  expect(wind(50, 10, 0, -1, 5).every(one => one.y < 9)).toBe(true)
  expect(isSound(wind(50, 10, 1, -1, 5))).toBe(true)
})

test('feet raise dust only on the way, and the dance has music', () => {
  const walk: Plan = { kind: 'walk', since: 0, ticks: 60, from: 0, to: -50 }
  expect([0, 60].map(tick => idleShapes(walk, tick, 80, 19).length)).toEqual([0, 0])
  expect(idleShapes(walk, 30.5, 80, 19).length > 5).toBe(true)
  const dance = trickAt(-20, 0, DANCE)
  expect(idleShapes(dance, 10.5, 80, 19).length > 5).toBe(true)
  expect([0, dance.ticks].map(tick => idleShapes(dance, tick, 80, 19).length)).toEqual([0, 0])
  expect(idleShapes(trickAt(-20, 0, 1), 10, 80, 19)).toHaveLength(0)
  for (let tick = 0; tick < 60; tick += 0.3) expect(isSound(idleShapes(walk, tick, 80, 19)) && isSound(idleShapes(dance, tick, 80, 19))).toBe(true)
})

test('the light, the steam and the sparks of the keys turn with the desk', () => {
  for (let tick = 0; tick < 60; tick += 0.37) {
    const left = deskShapes(tick, 'code', false, true)
    const right = deskShapes(tick, 'code', true, true)
    expect(isSound([...left.behind, ...left.front, ...right.behind, ...right.front])).toBe(true)
    expect(Math.abs(left.front[0]!.x + right.front[0]!.x + left.front[0]!.w - 66) < 0.001).toBe(true)
  }
  expect(deskShapes(5, 'code', false, false).front.length < deskShapes(5, 'code', false, true).front.length).toBe(true)
})

const boxesOf = async (ui: any): Promise<any[]> => (await ui.findAll({ type: 'Box', in: 'buddy' })).map((one: any) => one.props)
const PAPER = /^#(ef5b7b|f6c945|4aa35a|4a86d8|a77be0|f08a24)[0-9a-f]{2}$/
const count = async (ui: any, color: RegExp) => (await boxesOf(ui)).filter(one => color.test(String(one.backgroundColor))).length

test('confetti rains when longer work is done, not after a moment, and is soon gone', async ($, on) => {
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('turn.complete', () => ({ text: '' }))
  for (const [ms, isLong] of [[600, false], [5000, true]] as const) {
    const ui = await $.ui.mount(CELL)
    await $.turn.start({ text: 'go', turnId: 't' } as never)
    await ui.advance(ms)
    await $.turn.complete(END)
    await ui.advance(1200)
    expect((await count(ui, PAPER)) > 20).toBe(isLong)
    // None of it leaves the region.
    for (const one of await boxesOf(ui)) if (one.left !== undefined) expect(one.left >= 0 && one.top >= 0 && one.left + one.width <= 143.01 && one.top + one.height <= 20.01).toBe(true)
    await ui.advance(2500)
    expect((await count(ui, PAPER)) < 20).toBe(true)
    await ui.unmount()
  }
})

test('hearts rise under your mouse, one after another', async $ => {
  const ui = await $.ui.mount(CELL)
  const HEART = /^#(ef5b7b|f58aa3)/
  expect(await count(ui, HEART)).toBe(0)
  for (let i = 0; i < 10; i += 1) {
    await ui.pointer({ type: 'move', x: 113 + (i % 3), y: 18, in: 'buddy' })
    await ui.advance(50)
  }
  // Five or so rows each, and not one for each move.
  const seen = await count(ui, HEART)
  expect(seen >= 5 && seen < 25).toBe(true)
  await ui.advance(3000)
  expect(await count(ui, HEART)).toBe(0)
  await ui.unmount()
})
