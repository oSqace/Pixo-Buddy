import { expect, test } from 'claude-code/testing'

import { deskShapes, effectShapes, fitting, idleShapes, older, quake } from '../hooks/effects'
import type { Effect } from '../hooks/effects'
import { napAt, SPARKLING, trickAt } from '../hooks/idle'
import type { Shape } from '../hooks/pixels'
import { BURN, butterfly, FLUTTER, flutter, hotKeys, signs, SMOKE, sweat, sweatOf } from '../hooks/sparkle'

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
const base = { x: 60, y: 19.9, power: 1.5, seed: 7 }

test('stars, lightning, rockets and ideas are sound all their life, and end', () => {
  for (const [kind, age] of [['hit', 0], ['bolt', 0], ['rocket', -20], ['bulb', 0]] as const) {
    let all: Effect[] = [{ ...base, kind, age }]
    let steps = 0
    let most = 0
    while (all.length > 0 && steps < 1000) {
      const { behind, front } = effectShapes(all, 0.4)
      if (!isSound([...behind, ...front])) throw new Error(`${kind} at ${steps}`)
      if (all[0]!.age < -1) expect(behind.length + front.length).toBe(0)
      most = Math.max(most, behind.length + front.length)
      all = older(all)
      steps += 1
    }
    expect(steps < 100 && most > 8 && most < 260).toBe(true)
  }
})

test('however much happens at once, there are never too many parts, and the newest is kept', () => {
  const many: Effect[] = Array.from({ length: 10 }, (_, i) => ({ ...base, x: 60 + i, kind: i % 2 === 0 ? 'hit' as const : 'bolt' as const, age: 10 - i }))
  const { behind, front } = fitting(many, 0, 250)
  expect(behind.length + front.length <= 250 && behind.length + front.length > 40).toBe(true)
  for (let age = 0; age < 60; age += 1) expect(fitting([{ ...base, kind: 'hit', age }], 0, 250).behind.length > 0 || age > 55).toBe(true)
})

test('all shakes after a hard hit, a little and not for long', () => {
  const far = (power: number, age: number) => {
    const { x, up } = quake([{ ...base, kind: 'hit', power, age }], 0)

    return Math.abs(x) + up
  }
  expect(far(0.6, 2)).toBe(0)
  expect(far(1.4, 2) > 0.1 && far(1.4, 2) < 1).toBe(true)
  expect(far(1.4, 18)).toBe(0)
})

test('it sweats only when it is shaken wildly', () => {
  expect(sweatOf(0.5, 0.1)).toBe(0)
  expect(sweatOf(3.4, 0)).toBe(1)
  // The same all through a swing, as that comes and goes.
  expect(Math.abs(sweatOf(2.4, 0) - sweatOf(0, 2.4 / 4.5)) < 0.01).toBe(true)
  expect(sweat(50, 10, 0, 5)).toHaveLength(0)
  for (let age = 0; age < 60; age += 0.7) {
    const drops = sweat(50, 10, 1, age)
    expect(isSound(drops) && drops.every(one => Math.abs(one.x + one.w / 2 - 50) > 4.4)).toBe(true)
  }
})

test('the keys smoke after half a minute and burn after one', () => {
  expect(hotKeys(SMOKE)).toHaveLength(0)
  expect(hotKeys(SMOKE + 50)).toHaveLength(10)
  expect(hotKeys(BURN + 50)).toHaveLength(30)
  for (let tick = SMOKE; tick < BURN + 200; tick += 1.3) expect(isSound(hotKeys(tick))).toBe(true)
  // Its eyes stay free: they end at 7.2.
  for (let tick = BURN + 40; tick < BURN + 200; tick += 1.3) {
    expect(hotKeys(tick).filter(one => one.color.length === 7 && one.x > 30.2 && one.x < 36).every(one => one.y > 6.7)).toBe(true)
  }
})

test('signs float up only while it writes code', () => {
  for (let tick = 0; tick < 90; tick += 0.7) expect(isSound(signs(tick))).toBe(true)
  expect(deskShapes(40, 'code', false, true).front.length > deskShapes(40, 'read', false, true).front.length).toBe(true)
})

test('it sparkles as it stretches and hops, and fireflies come as it sleeps', () => {
  for (const trick of SPARKLING) {
    const plan = trickAt(-40, 0, trick)
    let most = 0
    for (let tick = 0; tick <= plan.ticks; tick += 0.3) {
      const shapes = idleShapes(plan, tick, 100, 19)
      expect(isSound(shapes)).toBe(true)
      most = Math.max(most, shapes.length)
    }
    expect(most > 6).toBe(true)
  }
  const nap = napAt(-40, 0, 150)
  expect(idleShapes(nap, 0, 100, 19)).toHaveLength(0)
  expect(idleShapes(nap, 60, 100, 19).length >= 6).toBe(true)
  expect(idleShapes(nap, 150, 100, 19)).toHaveLength(0)
  // Softly: from picture to picture none moves or lights up by much.
  const cores = (tick: number) => idleShapes(nap, tick, 100, 19).filter(one => one.color.startsWith('#f6ffc2'))
  for (let tick = 0; tick < 150; tick += 0.107) {
    expect(isSound(idleShapes(nap, tick, 100, 19))).toBe(true)
    const [now, next] = [cores(tick), cores(tick + 0.107)]
    if (now.length !== next.length) continue
    now.forEach((one, i) => {
      const other = next[i]!
      expect(Math.abs(one.x - other.x) < 0.05 && Math.abs(one.y - other.y) < 0.02).toBe(true)
      expect(Math.abs(parseInt(one.color.slice(7), 16) - parseInt(other.color.slice(7), 16)) < 12).toBe(true)
    })
  }
})

const boxesOf = async (ui: any): Promise<any[]> => (await ui.findAll({ type: 'Box', in: 'buddy' })).map((one: any) => one.props)
const count = async (ui: any, color: RegExp) => (await boxesOf(ui)).filter(one => color.test(String(one.backgroundColor))).length

test('the butterfly glides on its way without a jump', () => {
  for (const way of [1, -1] as const) {
    const fly = { from: 60, way, age: 0 }
    let before = flutter(fly, 0)
    // As it is drawn: some three pictures to two steps.
    for (let age = 0.64; age < FLUTTER; age += 0.64) {
      const now = flutter(fly, age)
      const on = (now.x - before.x) * way
      expect(on > 0 && on < 0.15 && Math.abs(now.up - before.up) < 0.05).toBe(true)
      expect(isSound(butterfly(fly, age, 17))).toBe(true)
      before = now
    }
  }
})

test('a butterfly comes every 20 to 60 seconds, and each picture of it is another', { timeoutMs: 60000 }, async $ => {
  const ui = await $.ui.mount(CELL)
  const wing = async () => (await boxesOf(ui)).filter(one => /^#(5fa8ea|9ccbf5)[0-9a-f]{2}$/.test(String(one.backgroundColor)))
  const pauses: number[] = []
  let since = 0
  let isThere = false
  let smooth = 0
  for (let ms = 0; ms < 420_000; ms += 500) {
    await ui.advance(500)
    // Your hand near it keeps it from its naps, as no butterfly comes then.
    if (ms % 10_000 === 0) await ui.pointer({ type: 'move', x: 60, y: 2, in: 'buddy' })
    const now = (await wing()).length > 0
    if (now && !isThere) pauses.push(ms - since)
    if (!now && isThere) since = ms
    if (now && isThere && smooth < 40) {
      const left = JSON.stringify(await wing())
      await ui.advance(16)
      if (JSON.stringify(await wing()) !== left) smooth += 1
      else if ((await wing()).length > 0) throw new Error('it stands still')
    }
    isThere = now
  }
  expect(pauses.length >= 3 && smooth > 10).toBe(true)
  expect(pauses.every(one => one >= 19_000)).toBe(true)
  await ui.unmount()
})
test('fireworks go up when a minute of work is done, and an idea lights up on the way', async ($, on) => {
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('turn.complete', () => ({ text: '' }))
  on('tool.call', () => ({ result: 'ok', isError: false, text: 'ok' }) as never)
  const ui = await $.ui.mount(CELL)
  await $.turn.start({ text: 'go', turnId: 't' } as never)
  await ui.advance(66_000)
  // The keys burn by now.
  expect((await count(ui, /^#f0572a$/)) > 0).toBe(true)
  await $.turn.complete(END)
  let sparks = 0
  for (let i = 0; i < 30; i += 1) {
    await ui.advance(100)
    sparks = Math.max(sparks, await count(ui, /^#(ff6b81|6fd3ff|8be08f|c79bff|ffd45e|fff3c4)/))
    for (const one of await boxesOf(ui)) if (one.left !== undefined) expect(one.left >= 0 && one.top >= 0 && one.left + one.width <= 143.01 && one.top + one.height <= 20.01).toBe(true)
  }
  expect(sparks > 15).toBe(true)
  await ui.unmount()
})
