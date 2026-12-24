import { expect, test } from 'claude-code/testing'

import { drag, drift, grab, launch, release, spotOf } from '../hooks/air'
import { deskShapes } from '../hooks/effects'
import { FACES, guestsIn, leaving, visiting } from '../hooks/friends'
import { blocksOf } from '../hooks/pixels'
import { shapesOf } from '../hooks/scene'
import { expectWord, newTurns, pacer, takeTurns } from '../hooks/turns'
import { working } from '../hooks/work'
import type { Activity } from '../types'

const CELL = {
  plugin: 'pixo-buddy',
  component: 'BesidePrompt',
  requestId: 'beside',
  surface: 'desktop',
  props: { maxColumns: 20, floatRows: 14, floatColumns: 143, isWorking: false, view: {} },
} as const
const ROOM = { far: 86.5, gutter: 21.5, high: 38 }
const FUR = '#8a7bd8'

test('it is drawn here until the backdrop has heard, then there, and here again', () => {
  const turns = newTurns()
  // Picked up: this one draws it until the word is through, and a moment longer.
  expectWord(turns, 0, true, 'bar')
  for (let i = 0; i < 8; i += 1) takeTurns(turns, 0, true)
  expect(turns.share).toBe('bar')
  takeTurns(turns, 1, true)
  expect(turns.share).toBe('bar')
  takeTurns(turns, 1, true)
  expect(turns.share).toBe('both')

  // Let go: the backdrop has it alone, however long the word takes.
  expectWord(turns, 1, false, 'sky')
  for (let i = 0; i < 20; i += 1) {
    takeTurns(turns, 1, false)
    expect(turns.share).toBe('sky')
  }
  let steps = 0
  while (turns.share === 'sky' && steps < 100) {
    takeTurns(turns, 2, false)
    steps += 1
  }
  expect(steps > 10 && steps < 26).toBe(true)
  expect(turns.share).toBe('both')
})

test('let go before the press was heard, it stays here until the backdrop knows', () => {
  const turns = newTurns()
  expectWord(turns, 4, true, 'bar')
  takeTurns(turns, 4, true)
  expectWord(turns, 4, false, 'bar')
  // The word of the press alone is not enough.
  for (let i = 0; i < 6; i += 1) takeTurns(turns, 5, false)
  expect(turns.share).toBe('bar')
  takeTurns(turns, 6, false)
  takeTurns(turns, 6, false)
  expect(turns.share).toBe('sky')
})

test('a word that never comes does not hide it for good', () => {
  for (const share of ['bar', 'sky'] as const) {
    const turns = newTurns()
    expectWord(turns, 0, false, share)
    let steps = 0
    while (turns.share !== 'both' && steps < 500) {
      takeTurns(turns, 0, false)
      steps += 1
    }
    expect(steps < 100).toBe(true)
  }
})

test('on a slow computer it keeps real time, and a burst does not make it hurry', () => {
  // Beats of 16 ms that come every 40 ms.
  let now = 0
  const slow = pacer(16, () => now)
  for (let i = 0; i < 60; i += 1) {
    now += 16
    slow.beat()
  }
  let told = 0
  const from = now
  for (let i = 0; i < 200; i += 1) {
    now += 40
    told += slow.beat()
  }
  expect(Math.abs(told - (now - from)) < 60).toBe(true)

  // A stall of 200 ms, then the beats it missed all at once.
  const before = now
  now += 200
  let after = 0
  for (let i = 0; i < 13; i += 1) after += slow.beat()
  for (let i = 0; i < 20; i += 1) {
    now += 16
    after += slow.beat()
  }
  expect(Math.abs(after - (now - before)) < 60).toBe(true)

  // Without a clock, or in a test that turns it by hand, the beats count.
  const none = pacer(16, () => null)
  const still = pacer(16, () => 5)
  for (let i = 0; i < 300; i += 1) expect([none.beat(), still.beat()]).toEqual([16, 16])
})

test('thrown, the figure on the bar is not there until the backdrop is done', async $ => {
  const ui: any = await $.ui.mount(CELL)
  const isThere = async () => (await ui.findAll({ type: 'Box', in: 'buddy' })).some((one: any) => one.props.width > 3 && one.props.backgroundColor === FUR)
  const hold = (type: string, x: number, y: number) => ui.pointer({ type, x, y, in: 'buddy', button: 'left' })
  expect(await isThere()).toBe(true)
  await hold('down', 114, 12)
  await ui.advance(300)
  expect(await isThere()).toBe(true)
  for (let x = 112; x >= 80; x -= 4) {
    await hold('move', x, 7)
    await ui.advance(25)
    expect(await isThere()).toBe(true)
  }
  await hold('up', 80, 7)
  // At once it is gone from here: both are never seen.
  expect(await isThere()).toBe(false)
  await ui.advance(250)
  expect(await isThere()).toBe(false)
  // And it is back for good.
  await ui.advance(900)
  for (let i = 0; i < 20; i += 1) {
    expect(await isThere()).toBe(true)
    await ui.advance(100)
  }
  await ui.unmount()
})

test('set down softly it is there all the time, as the backdrop is behind all that is written', async $ => {
  const ui: any = await $.ui.mount(CELL)
  const isThere = async () => (await ui.findAll({ type: 'Box', in: 'buddy' })).some((one: any) => one.props.width > 3 && one.props.backgroundColor === FUR)
  const hold = (type: string, x: number, y: number) => ui.pointer({ type, x, y, in: 'buddy', button: 'left' })
  await hold('down', 114, 12)
  await hold('move', 90, 9)
  await ui.advance(500)
  await hold('up', 90, 9)
  for (let i = 0; i < 60; i += 1) {
    expect(await isThere()).toBe(true)
    await ui.advance(25)
  }
  // Tapped, too.
  await hold('down', 90, 12)
  await hold('up', 90, 12)
  for (let i = 0; i < 60; i += 1) {
    expect(await isThere()).toBe(true)
    await ui.advance(25)
  }
  await ui.unmount()
})
test('after a flight it stands for two seconds before it builds its desk again', { timeoutMs: 20000 }, async $ => {
  const ui: any = await $.ui.mount({ ...CELL, props: { ...CELL.props, isWorking: true } })
  const colors = async (): Promise<string[]> => (await ui.findAll({ type: 'Box', in: 'buddy' })).map((one: any) => String(one.props.backgroundColor))
  const hasDesk = async () => (await colors()).some(one => one.startsWith('#8a5a3a') || one.startsWith('#6b6f78'))
  const hold = (type: string, x: number, y: number) => ui.pointer({ type, x, y, in: 'buddy', button: 'left' })
  await ui.advance(5000)
  expect(await hasDesk()).toBe(true)
  await hold('down', 114, 12)
  await hold('move', 80, 12)
  await ui.advance(400)
  expect(await hasDesk()).toBe(false)
  await hold('up', 80, 12)
  // Set down where it stands: two seconds of nothing, and then piece by piece.
  let waited = 0
  while (!(await hasDesk()) && waited < 6000) {
    await ui.advance(50)
    waited += 50
  }
  if (waited < 1900 || waited > 2700) throw new Error(`it waited ${waited} ms`)
  expect((await colors()).includes('#5a4ca3')).toBe(false)
  await ui.advance(3000)
  expect((await colors()).includes('#5a4ca3')).toBe(true)
  await ui.unmount()
})

test('however wildly it is thrown, it is never too fast to be seen', () => {
  for (const bounce of [1, 50, 60, 80, 100]) {
    for (const [x, up] of [[3, 1.5], [-3, 1.5], [3, -1.5], [0, 1.5], [0.4, 0.2]] as const) {
      const air = grab(-40, 10, 0, 0)
      drag(air, 0, 0, ROOM)
      air.speed = { x, up }
      release(air, ROOM)
      launch(air, bounce)
      for (let i = 0; i < 4000; i += 1) {
        const from = { place: air.place, up: air.up }
        expect(Math.abs(air.speed.x) <= 4 && Math.abs(air.speed.up) <= 2.2).toBe(true)
        if (!drift(air, { ...ROOM, bounce })) break
        expect(Math.abs(air.place - from.place) <= 4.01 && Math.abs(air.up - from.up) <= 2.21).toBe(true)
        expect(air.place >= -112 && air.place <= 24 && air.up >= 0 && air.up <= ROOM.high).toBe(true)
      }
    }
  }
})

test('where it is let go is told so that both start from the very same place', () => {
  for (const [place, up] of [[-109, 1], [-40, 10.3], [0, 37.9], [23, 5]] as const) {
    const air = grab(place, up, 0, 0)
    const was = { place: air.place, up: air.up }
    release(air, ROOM)
    expect(Math.abs(air.place - was.place) < 0.1 && Math.abs(air.up - was.up) < 0.06).toBe(true)
    const { x, y } = spotOf(air, ROOM)
    expect(x >= -16.001 && x <= 16.001 && y >= -16.001 && y <= 16.001).toBe(true)
  }
})

test('one after another all its friends come to see it, in blocks as big as its own', () => {
  const seen = new Set<string>()
  expect(visiting(40, 0)).toHaveLength(0)
  for (let first = 0; first < 8; first += 1) {
    for (let age = 50.5; age < 151; age += 0.7) {
      const all = visiting(age, first)
      expect(all.length <= 32).toBe(true)
      expect(all.every(one => [one.x, one.y].every(Number.isFinite) && one.w >= 0.3 && one.h > 0 && /^#([0-9a-f]{6}|[0-9a-f]{8})$/.test(one.color))).toBe(true)
    }
    seen.add(JSON.stringify(visiting(80, first).map(one => one.color)))
    // It sits right on the screen, whose top is at 4.4.
    const feet = Math.max(...visiting(60, first).map(one => one.y + one.h))
    expect(Math.abs(feet - 4.42) < 0.1).toBe(true)
  }
  expect(seen.size).toBe(8)
  // In long work they take turns.
  expect([40, 60, 160, 260].map(guestsIn)).toEqual([0, 1, 2, 3])
  expect(JSON.stringify(visiting(180, 0).map(one => one.color))).toBe(JSON.stringify(visiting(80, 1).map(one => one.color)))
  for (let who = 0; who < 9; who += 1) {
    for (let age = 0; age <= 60; age += 1) expect(leaving(who, 60, 13.9, 1, age, 60).every(one => one.y + one.h <= 14.2 && Number.isFinite(one.x))).toBe(true)
  }
  expect(FACES).toHaveLength(7)
})

test('pixel art in few blocks is the same picture', () => {
  const rows = ['  AAAA  ', ' ABAABA ', 'AAACCAAA', ' A    A ']
  const drawn = rows.map(row => [...row].map(() => ' '))
  const blocks = blocksOf(rows)
  for (const { ink, x, y, w, h } of blocks) for (let r = y; r < y + h; r += 1) for (let c = x; c < x + w; c += 1) drawn[r]![c] = ink
  expect(drawn.map(row => row.join(''))).toEqual(rows)
  expect(blocks.length < 9).toBe(true)
})

test('no picture at its desk takes too many parts', () => {
  for (const activity of ['think', 'code', 'read', 'search', 'run', 'test', 'git', 'web', 'agent', 'plan', 'chat', 'image'] as Activity[]) {
    let most = 0
    for (let tick = 26; tick < 190; tick += 1.3) {
      const { behind, front } = deskShapes(tick, activity, false, true, Math.floor(tick) % 8)
      most = Math.max(most, behind.length + front.length + shapesOf({ ...working(tick, activity, false), place: 0 }, 60, 14).length)
    }
    if (most > 140) throw new Error(`${activity} takes ${most} parts`)
  }
})
