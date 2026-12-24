import { expect, test } from 'claude-code/testing'

import { phoneSvg } from '../hooks/phone'

const band = (surface: string) =>
  ({
    plugin: 'pixo-buddy',
    component: 'AbovePrompt',
    requestId: 'above',
    surface,
    props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 20, bodyColumns: 48, view: {} },
  }) as any

test('each drawing for the phone is small, and all of it is sound', () => {
  for (const mood of ['idle', 'asleep', 'working'] as const) {
    const svg = phoneSvg(mood, 1)
    if (svg.length > 70_000) throw new Error(`${mood}: ${svg.length}`)
    expect(/NaN|undefined|Infinity/.test(svg)).toBe(false)
    expect((svg.match(/<g[ >]/g) ?? []).length).toBe((svg.match(/<\/g>/g) ?? []).length)
    expect(phoneSvg(mood, 2) === svg).toBe(false)
  }
})

test('on the phone it sleeps, hops and works, and off it is gone', async ($, on) => {
  on('command.run', () => ({ text: '' }) as never)
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('turn.complete', () => ({ text: '' }))
  const ui: any = await $.ui.mount(band('mobile'))
  const says = async () => (await ui.find({ type: 'Svg' }))?.props.alt
  const labels = async () => JSON.stringify((await ui.findAll({ type: 'Button' })).map((one: any) => one.props.label ?? one.text ?? one.children))
  const run = (args: string) => ($.command as any).run({ command: 'pixo', args })
  expect(await says()).toContain('walks')
  const before = (await ui.find({ type: 'Svg' })).props.source

  await ui.press({ key: 'hop' })
  expect((await ui.find({ type: 'Svg' })).props.source === before).toBe(false)
  expect(await labels()).toContain('Sleep')
  await ui.press({ key: 'sleep' })
  expect(await says()).toContain('asleep')
  expect(await labels()).toContain('Wake')

  await $.turn.start({ text: 'go', turnId: 't' } as never)
  expect(await says()).toContain('types')
  await $.turn.complete({ answer: 'ok', durationMs: 1, isAborted: false, turnId: 't', reason: 'answer' } as never)
  expect(await says()).toContain('asleep')
  // Touched it wakes.
  await ui.press({ key: 'hop' })
  expect(await says()).toContain('walks')
  await run('off')
  expect(await says()).toBeUndefined()
  await ui.unmount()
})

test('there is no second one on the desktop', async $ => {
  const ui: any = await $.ui.mount(band('desktop'))
  expect(await ui.find({ type: 'Svg' })).toBeUndefined()
  await ui.unmount()
})
