import { expect, test } from 'claude-code/testing'

const CELL = {
  plugin: 'pixo-buddy',
  component: 'BesidePrompt',
  requestId: 'beside',
  surface: 'desktop',
  props: { maxColumns: 20, floatRows: 14, floatColumns: 143, isWorking: false, view: {} },
} as const
const END = { answer: 'ok', durationMs: 1, isAborted: false, turnId: 't', reason: 'answer' } as const

// The app refuses a picture that takes more than 100000 letters to write down.
test('with all going on at once the picture stays well within what the app takes', { timeoutMs: 60000 }, async ($, on) => {
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('turn.complete', () => ({ text: '' }))
  const ui = await $.ui.mount(CELL)
  let most = 0
  const watch = async (pictures: number) => {
    for (let i = 0; i < pictures; i += 1) {
      await ui.advance(48)
      most = Math.max(most, (await ui.findAll({ type: 'Box', in: 'buddy' })).length)
    }
  }
  await $.turn.start({ text: 'go', turnId: 't' } as never)
  await ui.advance(66_000)
  for (let round = 0; round < 3; round += 1) {
    await $.command.run({ command: 'pixo', args: '10' } as never)
    await watch(25)
  }
  await $.turn.complete(END)
  await $.command.run({ command: 'pixo', args: '10' } as never)
  await watch(90)
  expect(most > 150 && most < 480).toBe(true)
  await ui.unmount()
})
