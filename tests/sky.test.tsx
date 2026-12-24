import { expect, test } from 'claude-code/testing'

const BAR = {
  plugin: 'pixo-buddy',
  component: 'BesidePrompt',
  requestId: 'beside',
  surface: 'desktop',
  props: { maxColumns: 20, floatRows: 14, floatColumns: 143, isWorking: false, view: {} },
} as const
const SKY = {
  plugin: 'pixo-buddy',
  component: 'Backdrop',
  requestId: 'backdrop',
  surface: 'desktop',
  props: { scene: 'sky', plugin: 'pixo-buddy', glass: false },
} as const

test('lifted above its rows, the backdrop has it, and it comes back down', async $ => {
  const sky = await $.ui.mount(SKY)
  const bar = await $.ui.mount(BAR)
  const valuesOf = async () => (await sky.find({ type: 'Shader' }))!.props.values as any
  // Without the sparkles it loses, and its sweat.
  const boxes = async () => (await bar.findAll({ type: 'Box', in: 'buddy' })).filter((one: any) => !/^#(ffe680|ffc46b|8fd3ff|e6f1fa)/.test(String(one.props.backgroundColor))).length
  const hold = (type: 'down' | 'move' | 'up', x: number, y: number) => bar.pointer({ type, x, y, in: 'buddy', button: 'left' })
  const standing = await boxes()
  expect((await valuesOf()).grab).toBe(0)

  await hold('down', 114, 12)
  await bar.advance(100)
  const held = await valuesOf()
  expect([held.grab, held.width, held.gutter, held.rows % 512]).toEqual([1, 100, 21.5, 16 + 38])
  // Pressed at column 114.5 of 143, standing on the bar: from this alone the backdrop knows where the bar is,
  // even when the app names another box than the message box.
  expect(Math.abs(((held.speedX + 16) / 32) * 143 - 114.5) < 0.6).toBe(true)
  expect(held.speedUp).toBe(-8)
  // The bar ends at column 121.5 and the ground is row 14: the pointer is at -7 and 1.5.
  expect([held.x, held.y]).toEqual([7, -1.5])

  // Whole up to the end of its rows, then gone from the bar at once: never in parts, never two.
  const counts = new Set<number>()
  for (let y = 10; y >= -20; y -= 0.5) {
    await hold('move', 80, y)
    await bar.advance(25)
    counts.add(await boxes())
  }
  expect(counts.size).toBe(2)
  expect(await boxes()).toBe(Math.min(...counts))

  await hold('up', 80, -20)
  await bar.advance(50)
  const thrown = await valuesOf()
  // Let go, it tells where that was: 34 columns to the left of where it stood, and 32 rows up.
  expect(thrown.grab).toBe(2)
  const spot = { place: -112 + ((thrown.x + 16) / 32) * 135.5, up: (thrown.y + 16) * 3 }
  expect(Math.abs(spot.place + 34) < 1.5 && spot.up > 30 && spot.up < 35).toBe(true)
  expect(Math.abs(thrown.speedX) < 0.5 && thrown.speedUp > 0).toBe(true)
  await bar.advance(8000)
  expect((await boxes()) >= standing).toBe(true)
  await bar.unmount()
  await sky.unmount()
})

test('the backdrop knows the room before any press, and the height of a tall pane', async $ => {
  const sky = await $.ui.mount(SKY)
  const bar = await $.ui.mount({ ...BAR, viewport: { columns: 98, rows: 54 } })
  const valuesOf = async () => (await sky.find({ type: 'Shader' }))!.props.values as any
  await bar.advance(200)
  const told = await valuesOf()
  // A window of 1080 pixels: 54 rows of code, and 54 of the figure's own up to the title bar.
  expect([told.grab, told.width, told.gutter, told.rows % 512]).toEqual([0, 100, 21.5, 16 + 54])

  // Let go high up, the backdrop is told the same height again: nothing pulls it down.
  const hold = (type: 'down' | 'move' | 'up', y: number) => bar.pointer({ type, x: 114, y, in: 'buddy', button: 'left' })
  await hold('down', 12)
  for (let y = 10; y >= -36; y -= 2) {
    await hold('move', y)
    await bar.advance(25)
  }
  await hold('up', -36)
  await bar.advance(50)
  const thrown = await valuesOf()
  expect([thrown.grab, thrown.rows % 512]).toEqual([2, 16 + 54])
  await bar.advance(8000)
  await bar.unmount()
  await sky.unmount()
})

test('wherever it is pressed, the backdrop can tell from the word where the bar is', async $ => {
  const sky = await $.ui.mount(SKY)
  const bar = await $.ui.mount(BAR)
  const valuesOf = async () => (await sky.find({ type: 'Shader' }))!.props.values as any
  const hold = (type: 'down' | 'move' | 'up', x: number, y: number) => bar.pointer({ type, x, y, in: 'buddy', button: 'left' })
  let at = 114
  for (const next of [30, 90, 60]) {
    await hold('down', at, 12)
    await bar.advance(100)
    const { grab, y, speedX, speedUp, width, gutter } = await valuesOf()
    // In cells from the region's left edge, and rows above the bar, less than a cell off.
    const across = ((speedX + 16) / 32) * (width + 2 * gutter)
    expect(Math.abs(across - at - 0.5) < 0.6).toBe(true)
    expect(Math.abs(speedUp + 8 - y - 1.5) < 0.6).toBe(true)
    await hold('move', next, 12)
    await bar.advance(600)
    await hold('up', next, 12)
    // Set down it stands there, and is taken again before it walks off.
    await bar.advance(700)
    at = next
  }
  await bar.unmount()
  await sky.unmount()
})