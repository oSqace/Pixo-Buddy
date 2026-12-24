import { expect, test } from 'claude-code/testing'

import { drag, drift, FIRM, grab, settle, wobbling } from '../hooks/air'
import { shapesOf, STILL } from '../hooks/scene'

const ROOM = { far: 86.5, gutter: 21.5, high: 16.8 }
const PANE = 143
const FUR = '#8a7bd8'
const CELL = {
  plugin: 'pixo-buddy',
  component: 'BesidePrompt',
  requestId: 'beside',
  surface: 'desktop',
  props: { maxColumns: 20, floatRows: 20, floatColumns: 143, isWorking: false, view: {} },
} as const

const boxesOf = async (ui: any): Promise<any[]> => ui.findAll({ type: 'Box', in: 'buddy' })
/** The top left of its body, in one piece or in slices. */
const bodyOf = async (ui: any): Promise<{ left: number; top: number }> => {
  const parts = (await boxesOf(ui))
    .map(one => one.props)
    .filter(one => one.width > 3 && one.backgroundColor === FUR)

  return parts.reduce((best, one) => (one.top < best.top ? one : best))
}
const hold = (ui: any, type: string, x: number, y: number, button?: string) =>
  ui.pointer({ type, x, y, in: 'buddy', ...(button === undefined ? {} : { button }) })

/** An app that draws no backdrop: there this figure alone is seen, all the way. */
const withoutSky = async ($: any, on: any) => {
  on('session.start', (_: any, e: any) => ({ cwd: e.cwd }))
  on('command.register', () => ({ value: { command: 'pixo' } }))
  on('theme.set', () => ({ deny: 'no backdrop here' }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
}

test('the left button carries it, and let go it drops and stays there', async ($, on) => {
  await withoutSky($, on)
  const ui = await $.ui.mount(CELL)
  const start = await bodyOf(ui)
  expect(start.top).toBe(17)

  await hold(ui, 'down', 114, 18, 'left')
  await hold(ui, 'move', 71, 10, 'left')
  await ui.advance(100)
  const lifted = await bodyOf(ui)
  expect(Math.abs(lifted.left - (start.left - 43)) < 1).toBe(true)
  expect(Math.abs(lifted.top - 9) < 1).toBe(true)

  // It wobbles while it is held still, and does not fall.
  const pictures = new Set<string>()
  for (let i = 0; i < 20; i += 1) {
    await ui.advance(50)
    pictures.add(JSON.stringify(await ui.drawn({ in: 'buddy' })))
    expect(Math.abs((await bodyOf(ui)).top - 9) < 1).toBe(true)
  }
  expect(pictures.size > 15).toBe(true)

  await hold(ui, 'up', 71, 10, 'left')
  await ui.advance(300)
  const falling = await bodyOf(ui)
  expect(falling.top > 9 && falling.top < 17).toBe(true)
  // Its jelly goes on for a while where it landed.
  await ui.advance(5000)
  const down = await bodyOf(ui)
  expect(down.top).toBe(17)
  expect(Math.abs(down.left - lifted.left) < 1).toBe(true)
  await ui.unmount()
})

test('it raises dust where it hits the bar, which is soon gone', async ($, on) => {
  await withoutSky($, on)
  const ui = await $.ui.mount(CELL)
  const specks = async () => (await boxesOf(ui)).filter(one => /^#(b3a79f|cfc4bb|e3d8ce)/.test(String(one.props.backgroundColor))).length
  await hold(ui, 'down', 114, 18, 'left')
  await hold(ui, 'move', 71, 8, 'left')
  await ui.advance(100)
  expect(await specks()).toBe(0)
  await hold(ui, 'up', 71, 8, 'left')
  let most = 0
  for (let i = 0; i < 40; i += 1) {
    await ui.advance(50)
    most = Math.max(most, await specks())
  }
  expect(most > 20).toBe(true)
  await ui.advance(4000)
  expect(await specks()).toBe(0)
  await ui.unmount()
})

test('it stays in the region wherever the mouse goes', async $ => {
  const ui = await $.ui.mount(CELL)
  await hold(ui, 'down', 114, 18, 'left')
  for (const [x, y] of [[-11, -20], [145, -20], [145, 28], [-11, 28], [70, 12]] as const) {
    await hold(ui, 'move', x, y, 'left')
    await ui.advance(500)
    // Above its rows and at the edges the backdrop has it, and the region is bare.
    const parts = (await boxesOf(ui)).map(one => one.props).filter(one => one.backgroundColor !== undefined)
    // But for the sparkles it has lost on the way there.
    expect(parts.filter(one => !/^#(ffe680|ffc46b|e6f1fa)/.test(one.backgroundColor)).length > 0).toBe(x === 70)
    expect(parts.every(one => one.left >= 0 && one.left + one.width <= PANE + 0.001 && one.top >= 0)).toBe(true)
  }
  await ui.unmount()
})

test('only the left button on the figure takes it', async $ => {
  const ui = await $.ui.mount(CELL)
  for (const [x, y, button] of [[114, 18, 'right'], [60, 18, 'left'], [114, 5, 'left']] as const) {
    await hold(ui, 'down', x, y, button)
    await hold(ui, 'move', x - 20, 6, button)
    await ui.advance(100)
    expect((await bodyOf(ui)).top > 16.5).toBe(true)
    await hold(ui, 'up', x - 20, 6, button)
  }
  await ui.unmount()
})

test('a missed release lets it drop', async ($, on) => {
  await withoutSky($, on)
  const ui = await $.ui.mount(CELL)
  const lift = async () => {
    const { left } = await bodyOf(ui)
    await hold(ui, 'down', Math.round(left) + 4, 18, 'left')
    await hold(ui, 'move', 80, 8, 'left')
    await ui.advance(100)
    expect((await bodyOf(ui)).top < 10).toBe(true)
  }
  await lift()
  await hold(ui, 'move', 80, 8)
  await ui.advance(1500)
  expect((await bodyOf(ui)).top > 16.5).toBe(true)

  await lift()
  await ui.setWindowFocused(false)
  await ui.advance(2000)
  expect((await bodyOf(ui)).top > 16.5).toBe(true)
  await ui.unmount()
})

test('taken from its desk, it types again where you drop it', async $ => {
  const ui = await $.ui.mount({ ...CELL, props: { ...CELL.props, isWorking: true } })
  const table = async () => (await boxesOf(ui)).find(one => Math.abs(one.props.width - 25.4) < 0.01)?.props
  // It has put up its desk by then.
  await ui.advance(4000)
  expect(await table()).toBeDefined()
  await hold(ui, 'down', 114, 18, 'left')
  await hold(ui, 'move', 31, 10, 'left')
  await ui.advance(300)
  expect(await table()).toBeUndefined()
  await hold(ui, 'up', 31, 10, 'left')
  await ui.advance(3000)
  expect((await bodyOf(ui)).left < 32).toBe(true)
  expect((await table()).left < 32).toBe(true)
  await ui.unmount()
})

test('a terminal carries it too', async $ => {
  const ui = await $.ui.mount({ ...CELL, surface: 'terminal', props: { ...CELL.props, floatColumns: 100 } })
  const at = async () => (await boxesOf(ui)).find(one => one.props.flexDirection === 'column')?.props
  expect((await at()).top).toBe(17)
  await hold(ui, 'down', 93, 18, 'left')
  await hold(ui, 'move', 40, 9, 'left')
  await ui.advance(100)
  expect((await at()).top).toBe(8)
  expect((await at()).left).toBe(36)
  await hold(ui, 'up', 40, 9, 'left')
  await ui.advance(2000)
  expect((await at()).top).toBe(17)
  await ui.unmount()
})

test('swung about hard, every picture is whole and every fall ends', () => {
  const air = grab(-20, 0, 50, 18)
  for (let i = 0; i < 400; i += 1) {
    drag(air, i % 20 < 10 ? 0 : 200, (i * 7) % 20, ROOM)
    drift(air, ROOM)
    const view = wobbling(air)
    const shapes = shapesOf({ ...view, place: view.place - ROOM.gutter }, PANE, 20)
    expect(shapes.every(one => one.x >= 0 && one.y >= 0 && one.x + one.w <= PANE + 0.001 && one.y + one.h <= 20.001)).toBe(true)
    // Four legs of four parts, ten slices, a shade, a tail and two ears of three, two paws, two eyes of three parts
    // and three of pink; a foot may be cut.
    expect(shapes.length >= 36 && shapes.length <= 47).toBe(true)
  }
  air.isHeld = false
  let frames = 0
  while (drift(air, ROOM) && frames < 2000) frames += 1
  expect(frames < 400).toBe(true)
  expect(air.up).toBe(0)
})

/** Holds it at a place and height, throws it, and gives the way it flew. */
const thrown = (place: number, up: number, x: number, rise: number) => {
  const air = grab(place, up, 0, 0)
  air.speed = { x, up: rise }
  air.isHeld = false
  const way = [{ place: air.place, up: air.up }]
  while (drift(air, ROOM)) {
    way.push({ place: air.place, up: air.up })
    if (way.length > 2000) throw new Error('never lands')
  }

  return { way, air }
}

test('thrown, it flies on in a bow and lands on the bar', () => {
  const { way, air } = thrown(-60, 5, 0.8, 0.6)
  const top = Math.max(...way.map(one => one.up))
  // It rises first, further to the right all the time, and comes down again.
  expect(top > 8 && top < 12).toBe(true)
  expect(way.findIndex(one => one.up === top) > 5).toBe(true)
  expect(air.place > -35 && air.place <= 0).toBe(true)
  expect(air.up).toBe(0)
})

test('from anywhere and however hard, it stays in the pane and ends on the bar', () => {
  for (const place of [-108, -86.5, -40, 0, 21.5]) {
    for (const x of [-3, -0.5, 0, 0.5, 3]) {
      for (const rise of [-1.5, 0, 1.5]) {
        const { way, air } = thrown(place, 8, x, rise)
        expect(way.every(one => one.place >= -109.5 && one.place <= 23.5 && one.up >= 0 && one.up <= 16.8)).toBe(true)
        expect(air.place >= -86.5 && air.place <= 0).toBe(true)
        expect(way.length < 500).toBe(true)
      }
    }
  }
})

test('the hand gives it its swing; one that stops first throws nothing', async ($, on) => {
  await withoutSky($, on)
  const flown = async (pause: number) => {
    const ui = await $.ui.mount(CELL)
    await hold(ui, 'down', 114, 18, 'left')
    for (let x = 110; x >= 80; x -= 5) {
      await hold(ui, 'move', x, 10, 'left')
      await ui.advance(25)
    }
    await ui.advance(pause)
    const before = (await bodyOf(ui)).left
    await hold(ui, 'up', 80, 10, 'left')
    await ui.advance(400)
    const way = before - (await bodyOf(ui)).left
    await ui.unmount()

    return way
  }
  expect((await flown(0)) > 12).toBe(true)
  expect(Math.abs(await flown(1000)) < 1.5).toBe(true)
})

test('pushed or thrown against a side, it is pressed flat there and springs back', () => {
  const held = (x: number, y: number) => {
    const air = grab(-40, 0, 0, 0)
    for (let i = 0; i < 10; i += 1) {
      drag(air, x, y, ROOM)
      drift(air, ROOM)
    }

    return air
  }
  for (const [x, y, side] of [[90, -8, 'right'], [-120, -8, 'left'], [0, -40, 'ceiling'], [0, 20, 'floor']] as const) {
    const air = held(x, y)
    expect([air.side, air.flat > 0.5]).toEqual([side, true])
    // Back in the open it is itself again.
    for (let i = 0; i < 40; i += 1) {
      drag(air, 0, -8, ROOM)
      drift(air, ROOM)
    }
    expect(air.flat < 0.01).toBe(true)
  }
  expect(held(0, -8).flat < 0.01).toBe(true)

  const air = grab(-40, 8, 0, 0)
  air.speed = { x: 0, up: 1.5 }
  air.isHeld = false
  const sides = new Set<string>()
  while (drift(air, ROOM)) if (air.flat > 0.2) sides.add(air.side)
  expect([...sides]).toEqual(['ceiling', 'floor'])
})

test('stopped short it goes on jiggling for long, and then stands quite still', () => {
  const air = grab(-40, 8, 0, 0)
  for (let i = 0; i < 20; i += 1) {
    drag(air, i * 1.5, 0, ROOM)
    drift(air, ROOM)
  }
  // The hand is still now: its feet swing through a few times, and after three seconds all of it hangs still.
  let turns = 0
  let last = air.swing
  for (let i = 0; i < 100; i += 1) {
    drag(air, 28.5, 0, ROOM)
    drift(air, ROOM)
    if (Math.sign(air.swing) !== Math.sign(last)) turns += 1
    last = air.swing
  }
  expect(turns >= 2).toBe(true)
  for (let i = 0; i < 60; i += 1) drift(air, ROOM)
  const still = JSON.stringify(wobbling(air))
  for (let i = 0; i < 40; i += 1) {
    drift(air, ROOM)
    expect(JSON.stringify(wobbling(air))).toBe(still)
  }

  const jelly = { ...FIRM, swing: 3.6, belly: 2, stretch: -0.45 }
  let steps = 0
  while (Object.values(jelly).some(one => one !== 0) && steps < 1000) {
    settle(jelly)
    steps += 1
  }
  expect(steps > 30 && steps < 120).toBe(true)
})

test('at the edge its jelly does not swing through it', () => {
  for (const sway of [-3.6, 3.6]) {
    for (const stretch of [-0.45, 0, 0.6]) {
      for (const side of ['floor', 'right'] as const) {
        const view = { ...STILL, up: 5, sway, stretch, belly: 2, ripple: 1, flat: side === 'right' ? 1 : 0, side, freeRight: 0 }
        // It ends at 38, at its paws, and its tail folds in; the region goes on beyond that here.
        const end = Math.max(...shapesOf({ ...view, place: -30 }, 100, 20).map(one => one.x + one.w))
        const edge = 100 - 40 + 38 - 30
        expect(end < edge + 0.35).toBe(true)
        if (side === 'right') expect(end > edge - 0.5).toBe(true)
      }
    }
  }
})

test('thrown, it can be caught in the air again', async ($, on) => {
  await withoutSky($, on)
  const ui = await $.ui.mount(CELL)
  await hold(ui, 'down', 114, 18, 'left')
  for (let x = 110; x >= 80; x -= 5) {
    await hold(ui, 'move', x, 10, 'left')
    await ui.advance(25)
  }
  await hold(ui, 'up', 80, 10, 'left')
  await ui.advance(150)
  // A pane of glass around it takes the press, all but clear.
  const glass = (await boxesOf(ui)).map(one => one.props).find(one => one.backgroundColor === '#00000003')
  const body = await bodyOf(ui)
  expect(glass.left < body.left - 3 && glass.left + glass.width > body.left + 10).toBe(true)
  expect(glass.top < body.top - 1 && glass.top + glass.height > body.top + 3).toBe(true)
  // Pressed beside it: it comes into the hand, and stays there.
  const x = Math.round(body.left) - 3
  const y = Math.round(body.top) + 1
  await hold(ui, 'down', x, y, 'left')
  await ui.advance(1500)
  const held = await bodyOf(ui)
  expect(Math.abs(held.left + 3.5 - x) < 5 && Math.abs(held.top + 1.5 - y) < 2.5).toBe(true)
  expect((await boxesOf(ui)).some(one => one.props.backgroundColor === '#00000003')).toBe(false)
  await ui.unmount()
})

test('a hand that leaves the window loses it, and it goes back to where it was', async $ => {
  for (const [x, y] of [[190, 8], [-60, 8], [70, 40]] as const) {
    const ui = await $.ui.mount(CELL)
    const start = (await bodyOf(ui)).left
    await hold(ui, 'down', 114, 18, 'left')
    await hold(ui, 'move', 100, 8, 'left')
    await ui.advance(200)
    await hold(ui, 'move', x, y, 'left')
    // The button stays down, and the hand far out.
    await ui.advance(6000)
    const home = await bodyOf(ui)
    expect(home.top > 15).toBe(true)
    if (x > 0) expect(Math.abs(home.left - start) < 25).toBe(true)
    // Back in the window it is not on the hand any more.
    await hold(ui, 'move', 60, 6, 'left')
    await ui.advance(200)
    // It may hop for joy just now, but not up to the hand.
    expect((await bodyOf(ui)).top > 15).toBe(true)
    await ui.unmount()
  }
})

/** Where it is on each of the next pictures. */
const wayOf = async (ui: any, pictures: number) => {
  const way: { x: number; y: number }[] = []
  for (let i = 0; i < pictures; i += 1) {
    await ui.advance(16)
    // The leaves of its head move with it, and hardly with its jelly.
    const { left, top } = await bodyOf(ui)
    way.push({ x: left, y: top })
  }

  return way
}

test('it falls evenly from picture to picture, faster and faster', async ($, on) => {
  await withoutSky($, on)
  const ui = await $.ui.mount(CELL)
  await hold(ui, 'down', 114, 18, 'left')
  await hold(ui, 'move', 80, 5, 'left')
  // Held until it hangs quite still.
  await ui.advance(5000)
  await hold(ui, 'up', 80, 5, 'left')
  const way = await wayOf(ui, 28)
  const speeds = way.slice(1).map((one, i) => one.y - way[i]!.y)
  // No picture stands still between two that move, and none jumps.
  for (let i = 4; i < speeds.length; i += 1) {
    expect(speeds[i]! > 0).toBe(true)
    expect(Math.abs(speeds[i]! - speeds[i - 1]!) < 0.12).toBe(true)
  }
  expect(speeds.at(-1)! > speeds[4]! * 2).toBe(true)
  await ui.unmount()
})

test('however far its feet swing, its legs stay in one piece', () => {
  for (const sway of [-3.6, -2, 2, 3.6]) {
    const legs = shapesOf({ ...STILL, up: 5, place: -30, sway, belly: 1 }, 100, 20).slice(0, 16)
    for (let i = 0; i < 16; i += 1) {
      const [one, next] = [legs[i]!, legs[i + 1]]
      if (i % 4 === 3 || next === undefined) continue
      expect(next.x < one.x + one.w && next.x + next.w > one.x).toBe(true)
    }
  }
})

test('its eyes keep their width however it swings', () => {
  for (const sway of [-3.6, 0.5, 3.6]) {
    const eyes = shapesOf({ ...STILL, up: 5, place: -30, sway, belly: 2, eyes: 'wide' }, 100, 20).filter(one => one.color === '#2b1d17')
    expect(eyes.length > 0 && eyes.every(one => one.w < 0.95)).toBe(true)
  }
})
