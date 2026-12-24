import { expect, test } from 'claude-code/testing'

import { wishOf } from '../hooks/register'
import { levelAt } from '../hooks/slider'

const PANE = {
  plugin: 'pixo-buddy',
  component: 'Pane',
  requestId: 'pixo',
  surface: 'desktop',
  props: { bodyColumns: 48, placement: 'dock' },
} as const
const SKY = {
  plugin: 'pixo-buddy',
  component: 'Backdrop',
  requestId: 'backdrop',
  surface: 'desktop',
  props: { scene: 'sky', plugin: 'pixo-buddy', glass: false },
} as const

test('what is typed after /pixo', () => {
  const told: [string, unknown][] = [
    ['', 'open'],
    ['bounce', 'open'],
    ['bouncemultiplier', 'open'],
    ['7', 7],
    ['bounce 7', 7],
    ['Bounce  10', 10],
    ['bouncemultiplier 3', 3],
    ['bounce multiplier 3', 3],
    ['reset', 5],
    ['100', 10],
    ['0', 'wrong'],
    ['bounce 11', 10],
    ['bounce -2', 'wrong'],
    ['bounce 2.5', 'wrong'],
    ['on', 'on'],
    [' OFF ', 'off'],
    ['dance', 'help'],
  ]
  for (const [typed, wish] of told) expect([typed, wishOf(typed)]).toEqual([typed, wish])
})

test('the command sets it, and the slider shows and sets it too', async ($, on) => {
  on('command.run', () => ({ text: '' }) as never)
  const pane: any = await $.ui.mount(PANE as any)
  const sky = await $.ui.mount(SKY)
  const grab = async () => ((await sky.find({ type: 'Shader' }))!.props.values as any).grab
  const shown = async () => JSON.stringify(await pane.drawn())
  expect(await shown()).toContain('Bounce: 5 of 10')
  expect(await pane.find({ type: 'Svg' })).toBeUndefined()
  expect(await grab()).toBe(0)

  expect((await ($.command as any).run({ command: 'pixo', args: 'bounce 8' })).text).toContain('8 of 10')
  await pane.advance(50)
  expect(await shown()).toContain('Bounce: 8 of 10')
  expect(await grab()).toBe(9 * 35)

  // Dragged to its right end and beyond, then all the way back to the left.
  const hold = (type: 'down' | 'move' | 'up', x: number) => pane.pointer({ type, x, y: 2, in: 'slider', button: 'left' })
  await hold('down', 30)
  await hold('move', 60)
  await pane.advance(100)
  expect(await shown()).toContain('Bounce: 10 of 10')
  await hold('move', 0)
  await pane.advance(100)
  await hold('up', 0)
  await pane.advance(100)
  expect(await shown()).toContain('Bounce: 1 of 10')
  // Let go, it follows the mouse no more.
  await pane.pointer({ type: 'move', x: 30, y: 2, in: 'slider' })
  await pane.advance(100)
  expect(await shown()).toContain('Bounce: 1 of 10')
  await pane.unmount()
  await sky.unmount()
})

test('off it is gone, also out of the hand, and on it stands on the bar again', async ($, on) => {
  on('command.run', () => ({ text: '' }) as never)
  const props = { maxColumns: 20, floatRows: 14, floatColumns: 143, isWorking: false, view: {} }
  const bar: any = await $.ui.mount({ plugin: 'pixo-buddy', component: 'BesidePrompt', requestId: 'beside', surface: 'desktop', props } as any)
  const sky = await $.ui.mount(SKY)
  const run = (args: string) => ($.command as any).run({ command: 'pixo', args })
  const clients = async () => (await bar.findAll({ type: 'Client' })).length
  expect(await clients()).toBe(1)
  await bar.pointer({ type: 'down', x: 114, y: 12, in: 'buddy', button: 'left' })
  await bar.pointer({ type: 'move', x: 80, y: -20, in: 'buddy', button: 'left' })
  await bar.advance(200)

  expect((await run('off')).text).toContain('off')
  expect(await clients()).toBe(0)
  expect(await sky.find({ type: 'Shader' })).toBeUndefined()

  expect((await run('on')).text).toContain('back')
  await bar.advance(200)
  expect(await clients()).toBe(1)
  const values = (await sky.find({ type: 'Shader' }))!.props.values as any
  expect(values.grab % 9).toBe(0)
  const boxes = (await bar.findAll({ type: 'Box', in: 'buddy' })).map((one: any) => one.props)
  expect(boxes.some((one: any) => one.backgroundColor === '#8a7bd8' && one.top > 10)).toBe(true)
  await bar.unmount()
  await sky.unmount()
})

/** The figure in the bar, and how it moves from now on: how high it gets, how far it goes along, and for how long. */
const watch = async (bar: any, seconds: number) => {
  let low = -Infinity
  let high = Infinity
  let left = Infinity
  let right = -Infinity
  let moved = 0
  let before = ''
  for (let i = 0; i < seconds * 20; i += 1) {
    await bar.advance(50)
    const body = (await bar.findAll({ type: 'Box', in: 'buddy' })).map((one: any) => one.props).filter((one: any) => one.backgroundColor === '#8a7bd8')
    const top = Math.min(...body.map((one: any) => one.top))
    const at = Math.min(...body.map((one: any) => one.left))
    const now = `${top.toFixed(1)} ${at.toFixed(1)}`
    if (now !== before) moved = i / 20
    before = now
    if (body.length === 0) continue
    low = Math.max(low, top)
    high = Math.min(high, top)
    left = Math.min(left, at)
    right = Math.max(right, at)
  }

  return { rise: low - high, way: right - left, moved }
}
const barWith = ($: any, isWorking: boolean) =>
  $.ui.mount({
    plugin: 'pixo-buddy',
    component: 'BesidePrompt',
    requestId: 'beside',
    surface: 'desktop',
    props: { maxColumns: 20, floatRows: 14, floatColumns: 143, isWorking, view: {} },
  })

for (const isWorking of [false, true]) {
  test(`a level typed is seen at once, ${isWorking ? 'also at work' : 'with no throw'}`, { timeoutMs: 30000 }, async ($, on) => {
    on('command.run', () => ({ text: '' }) as never)
    const bar: any = await barWith($, isWorking)
    await bar.advance(100)
    const seen: any[] = []
    for (const args of ['1', '5', '10']) {
      await ($.command as any).run({ command: 'pixo', args })
      seen.push(await watch(bar, 3))
      await bar.advance(20000)
    }
    expect(seen[0].rise > 0.4 && seen[1].rise > seen[0].rise * 2 && seen[2].rise > seen[1].rise).toBe(true)
    expect(seen[0].way < 12 && seen[2].way > 60).toBe(true)
    await bar.unmount()
  })
}

test('a level typed changes the next throw', { timeoutMs: 30000 }, async ($, on) => {
  on('command.run', () => ({ text: '' }) as never)
  const thrown: number[] = []
  for (const args of ['1', '5', '10']) {
    const bar: any = await barWith($, true)
    await bar.advance(100)
    await ($.command as any).run({ command: 'pixo', args })
    // Caught out of its hop or not, here it stands again.
    await bar.advance(25000)
    const body = (await bar.findAll({ type: 'Box', in: 'buddy' })).map((one: any) => one.props).filter((one: any) => one.backgroundColor === '#8a7bd8')
    const x = Math.min(...body.map((one: any) => one.left)) + 5
    await bar.pointer({ type: 'down', x, y: 12, in: 'buddy', button: 'left' })
    for (let i = 1; i <= 6; i += 1) {
      await bar.pointer({ type: 'move', x: x + (x > 70 ? -i : i), y: 12 - i, in: 'buddy', button: 'left' })
      await bar.advance(25)
    }
    await bar.pointer({ type: 'up', x: x + (x > 70 ? -6 : 6), y: 6, in: 'buddy', button: 'left' })
    // Until it is down: only then is there no glass about it.
    let steps = 0
    // Higher up the backdrop has it, and nothing is drawn here.
    const isUp = async () => {
      const colors = (await bar.findAll({ type: 'Box', in: 'buddy' })).map((one: any) => one.props.backgroundColor)

      return colors.includes('#00000003') || !colors.includes('#8a7bd8')
    }
    while (steps < 800 && (await isUp())) {
      steps += 1
      await bar.advance(50)
    }
    thrown.push(steps / 20)
    await bar.unmount()
  }
  expect({ thrown, isRight: thrown[1]! > thrown[0]! && thrown[2]! > thrown[1]! * 3 && thrown[2]! < 30 }).toEqual({ thrown, isRight: true })
})

test('each number of the slider is where its level is', () => {
  for (let level = 1; level <= 10; level += 1) {
    expect(Math.abs(levelAt(4 + ((level - 1) / 9) * 40, 48) - level) < 0.001).toBe(true)
  }
})
