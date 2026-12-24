import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

import type { Activity, BuddyProps, Lift } from '../types'
import { bounceOf } from './air'
import { phoneSvg, SAYS } from './phone'
import type { Mood } from './phone'
import { HEIGHT, WIDTH } from './pixels'

const touch = atom({ plugin: 'pixo-buddy', key: 'touch' } as const, 0)
const work = atom({ plugin: 'pixo-buddy', key: 'work' } as const, { isBusy: false, activity: 'code' })

const DOWN: Lift = { grab: 0, x: 0, y: 0, speedX: 0, speedUp: 0, width: 0, gutter: 0, rows: 16 + 37 }
const lift = atom({ plugin: 'pixo-buddy', key: 'lift' } as const, DOWN)
/** True where the app takes no backdrop: there the figure keeps to its rows. */
const noSky = atom({ plugin: 'pixo-buddy', key: 'noSky' } as const, false)

/** How much it bounces: 1 to 10. The figure and the backdrop reckon with bounceOf that. */
const USUAL = 5
const bounce = atom({ plugin: 'pixo-buddy', key: 'bounce' } as const, USUAL)
/** Sent away with /pixo off. */
const isOff = atom({ plugin: 'pixo-buddy', key: 'isOff' } as const, false)
const round = atom({ plugin: 'pixo-buddy', key: 'round' } as const, 0)
/** Grows by one whenever a level is set, for it to show that. */
const hop = atom({ plugin: 'pixo-buddy', key: 'hop' } as const, 0)
/** Sent to sleep with /pixo sleep, until you wake it. */
const isAsleep = atom({ plugin: 'pixo-buddy', key: 'isAsleep' } as const, false)
/** How often it was tapped to hop in the mobile app. */
const pats = atom({ plugin: 'pixo-buddy', key: 'pats' } as const, 0)
/** As in plugin.json: /pixo help tells which one runs. */
export const VERSION = '1.3.1'
const PANE = 'pixo'
const HELP = [
  '/pixo              open the bounce slider',
  '/pixo on           bring Pixo back',
  '/pixo off          send Pixo away',
  '/pixo sleep        send Pixo to sleep until you wake it',
  '/pixo wake         wake Pixo up (or just pick it up)',
  '/pixo bounce 1-10  set how much Pixo bounces (5 is normal, 10 is turbo)',
  '/pixo reset        back to normal',
  '/pixo help         show this list',
  `Version ${VERSION}`,
].join('\n')

/** In December it wears a red hat, and it snows. */
const isWinter = () => new Date().getMonth() === 11

/** A level it can bounce at. */
const isLevel = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 10

/** What is asked for after /pixo. */
export const wishOf = (args: string): number | 'on' | 'off' | 'sleep' | 'wake' | 'open' | 'wrong' | 'help' => {
  const text = args.trim().toLowerCase()
  if (/^(bounce[ -]?(multiplier)?)?$/.test(text)) return 'open'
  if (text === 'on' || text === 'off' || text === 'sleep' || text === 'wake') return text
  if (text === 'reset') return USUAL
  const level = /^(?:bounce[ -]?(?:multiplier)?\s*)?(-?\d+(?:[.,]\d+)?)$/.exec(text)?.[1]
  if (level === undefined) return 'help'

  // More than the most is the most.
  const wanted = Math.min(10, Number(level))

  return isLevel(wanted) ? wanted : 'wrong'
}

const SCENE = 'sky'
/** Nothing: the app's own ground stays as it is, and the figure is drawn over it. */
const EMPTY = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 9"></svg>'

/** A row of the app's code font, which it counts the pane in, and of a float; what the message box takes. In pixels. */
const CODE_ROW = 19
const ROW = 16
const BOX = 100
/** How high it is itself, up to the tips of its ears. */
const HEAD = 3.8
/** The rows a float may take at most. */
const FLOAT = 14

const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)

type Space = { width: number; gutter: number; rows: number; high: number }
type Told = Omit<Lift, 'grab'> & Space & { isHeld: boolean }

/** The room the figure says it has, checked. */
const spaceOf = (data: unknown): Space | null => {
  if (typeof data !== 'object' || data === null) return null
  const { width, gutter, rows, high } = data as Record<string, unknown>

  return isNumber(width) && isNumber(gutter) && isNumber(rows) && isNumber(high) ? { width, gutter, rows, high } : null
}

/** What else it tells, checked: where the hand has it, or where it was let go with five times its speed. */
const toldOf = (data: unknown, space: Space): Told | null => {
  const { isHeld, x, y, speedX, speedUp } = data as Record<string, unknown>
  if (typeof isHeld !== 'boolean' || !isNumber(x) || !isNumber(y) || !isNumber(speedX) || !isNumber(speedUp)) return null

  return { ...space, isHeld, x, y, speedX, speedUp }
}

/** The same for the backdrop, the height in one number. */
const roomOf = ({ width, gutter, rows, high }: Space) => ({
  width,
  gutter,
  rows: rows < FLOAT ? rows : 16 + Math.min(490, Math.floor(high)),
})

/** What a tool is for. Of a command it only looks for whether it tests something or is one of git. */
export const activityOf = (tool: string, command: unknown): Activity => {
  const name = tool.split('__').pop() ?? tool
  if (/^(Bash|PowerShell|Monitor)$|terminal|execute/i.test(name)) {
    const text = typeof command === 'string' ? command.slice(0, 2000) : ''
    if (/\b(tests?|jest|vitest|pytest|lint|eslint|tsc|validate)\b/i.test(text)) return 'test'

    return /(^|[\s;&|(])(git|gh)\s/.test(text) ? 'git' : 'run'
  }
  if (/plan|todo|^Task(Create|Update|List|Get|Stop|Output)$|^Cron|schedule/i.test(name)) return 'plan'
  if (/^(Agent|Task|SendMessage|Workflow)$|session|subagent/i.test(name)) return 'agent'
  if (/web|browser|chrome|fetch/i.test(tool)) return 'web'
  if (/image|picture|screenshot|widget|artifact|figma|design|gif|^SendUserFile$/i.test(tool)) return 'image'
  if (/^AskUserQuestion$|message|mail|slack|comment|chat/i.test(tool)) return 'chat'
  if (/^(Grep|Glob)$|search|find|list/i.test(name)) return 'search'
  if (/^Skill$|read|get_/i.test(name)) return 'read'

  return 'code'
}

/** Tool calls so far: only when the last of them ends is it back to thinking. */
let calls = 0

/** Edits of the message box so far; only every tenth is passed on. */
let edits = 0

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'pixo',
      description: 'Turn Pixo on or off, send it to sleep, or set how much it bounces, from 1 to 10',
      argumentHint: '[on | off | sleep | wake | bounce 1-10]',
      immediate: true,
    })
    await $.store.set('version', VERSION).catch(() => undefined)
    const kept = await $.store.get('bounce').catch(() => undefined)
    await update($, bounce, () => (isLevel(kept) ? kept : USUAL))
    const wasOff = await $.store.get('isOff').catch(() => undefined)
    await update($, isOff, () => wasOff === true)
    // A turn cut off by a restart never says that it ended.
    await update($, work, () => ({ isBusy: false, activity: 'code' as const }))
    await update($, isAsleep, () => false)
    await update($, lift, () => DOWN)
    const isRefused = await $.theme.set({ backdrop: { scene: SCENE, glass: false } }).then(
      () => false,
      () => true,
    )
    await update($, noSky, () => isRefused)

    return next(e)
  })

  on('command.run', { command: 'pixo' }, async ($, e) => {
    const wish = wishOf(e.args)
    if (wish === 'help') return { text: HELP }
    if (wish === 'on' || wish === 'off') {
      // It comes back standing on the bar, wherever it was when it went.
      await update($, lift, () => DOWN)
      await update($, round, last => last + 1)
      await update($, isOff, () => wish === 'off')
      await update($, isAsleep, () => false)
      await $.store.set('isOff', wish === 'off').catch(() => undefined)

      return { text: wish === 'on' ? 'Pixo is back.' : 'Pixo is off. Bring it back with /pixo on' }
    }
    if (wish === 'sleep' || wish === 'wake') {
      if (await read($, isOff)) return { text: 'Pixo is off. Bring it back with /pixo on' }
      await update($, isAsleep, () => wish === 'sleep')

      return { text: wish === 'sleep' ? 'Good night! Pixo sleeps until you pick it up or type /pixo wake. While Claude works, it gets up to work.' : 'Good morning! Pixo is awake.' }
    }
    if (wish === 'wrong') return { text: 'Please choose a whole number from 1 to 10, for example: /pixo bounce 7' }
    if (wish === 'open') {
      const { isPlaced } = await $.ui.open({ id: PANE, title: 'Pixo', rows: 10 })

      return { text: isPlaced ? 'Drag the slider to set how much Pixo bounces.' : HELP }
    }
    await update($, bounce, () => wish)
    await update($, isAsleep, () => false)
    await update($, hop, last => last + 1)
    // Set for now even where it cannot be kept.
    await $.store.set('bounce', wish).catch(() => undefined)

    return { text: `Pixo now bounces at ${wish} of 10.` }
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const level = await read($, bounce)
    if (e.surface !== 'terminal' && e.surface !== 'desktop') {
      const { Text } = $.ui.resolve(e)

      return <Text>{`Bounce: ${level} of 10. Set it with /pixo bounce 1-10.`}</Text>
    }
    const { Box, Text, Client } = $.ui.resolve(e)
    const isTerminal = e.surface === 'terminal'
    const columns = Math.max(24, Math.min(48, Math.floor(e.props.bodyColumns ?? 40)))
    const height = isTerminal ? 3 : 4

    return (
      <Box flexDirection="column" gap={1}>
        <Text bold>Pixo Buddy by Space</Text>
        <Text bold>{`Bounce: ${level} of 10`}</Text>
        <Client key="slider" module="./slider.tsx" props={{ level, columns, isTerminal }} width={columns} height={height} />
        <Text dimColor>1 hardly bounces, 5 is normal, 10 races all over the window.</Text>
      </Box>
    )
  })

  on('ui.message', async ($, e, next) => {
    if ((e.data as { isAwake?: unknown } | null)?.isAwake === true) {
      await update($, isAsleep, () => false)

      return next(e)
    }
    const wanted = (e.data as { bounce?: unknown } | null)?.bounce
    if (isLevel(wanted)) {
      await update($, bounce, () => wanted)
      await update($, isAsleep, () => false)
      await update($, hop, last => last + 1)
      await $.store.set('bounce', wanted).catch(() => undefined)

      return next(e)
    }
    const space = spaceOf(e.data)
    if (space === null) return next(e)
    const room = roomOf(space)
    const told = toldOf(e.data, space)
    if (told === null) {
      await update($, lift, last => ({ ...last, ...room }))
    } else {
      const { isHeld, x, y, speedX, speedUp } = told
      await update($, lift, last =>
        isHeld
          ? { ...last, ...room, grab: ((last.grab + (last.grab % 2)) % 8) + 1, x, y, speedX, speedUp }
          : { ...last, ...room, grab: ((last.grab + 1 - (last.grab % 2)) % 8) + 1, x, y, speedX, speedUp },
      )
      // The app says nothing when the pane gets higher or lower. Asked again now, it knows before the throw.
      if (isHeld) $.ui.invalidate('ui.render')
    }

    return next(e)
  })

  on('ui.render', { component: 'Backdrop' }, async ($, e, next) => {
    if (e.surface !== 'desktop' || e.props.plugin !== 'pixo-buddy' || e.props.scene !== SCENE) return next(e)
    const { Shader, Svg } = $.ui.resolve(e)
    if (await read($, isOff)) return <Svg source={EMPTY} alt="" />
    const told = await read($, lift)
    // A shader takes eight values at most: how much it bounces goes along with the first, as sky.ts says.
    // And so does its red hat with the last.
    const values = { ...told, rows: told.rows + (isWinter() ? 512 : 0), grab: told.grab + 9 * ((bounceOf(await read($, bounce)) + 50) % 100) }

    return (
      <Shader module="./sky.ts" values={values}>
        <Svg source={EMPTY} alt="" />
      </Shader>
    )
  })

  // Typing keeps it awake. What is typed is neither read nor changed.
  on('prompt.edit', ($, e, next) => {
    edits += 1
    if (edits % 10 === 1) void update($, touch, last => last + 1).catch(() => undefined)

    return next(e)
  })

  on('turn.start', async ($, e, next) => {
    if (e.agentId === undefined) await update($, work, () => ({ isBusy: true, activity: 'think' as const }))

    return next(e)
  })

  on('tool.call', async ($, e, next) => {
    if (e.agentId !== undefined) return next(e)
    calls += 1
    const call = calls
    const activity = activityOf(e.tool, (e as { command?: unknown }).command)
    // The figure must never cost a tool call its result.
    await update($, work, last => ({ ...last, activity })).catch(() => undefined)
    try {
      return await next(e)
    } finally {
      if (call === calls) await update($, work, last => ({ ...last, activity: 'think' as const })).catch(() => undefined)
    }
  })

  on('turn.complete', async ($, e, next) => {
    if (e.agentId === undefined) await update($, work, () => ({ isBusy: false, activity: 'code' as const }))

    return next(e)
  })

  // The mobile app has no place beside the prompt and no surface modules: there it is a drawing in the band above it.
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.surface !== 'mobile' || e.props.hasSurvey || (await read($, isOff))) return next(e)
    const { Box, Button, Svg } = $.ui.resolve(e)
    const isNapping = await read($, isAsleep)
    const mood: Mood = e.props.isWorking || (await read($, work)).isBusy ? 'working' : isNapping ? 'asleep' : 'idle'

    return (
      <Box flexDirection="column" gap={1}>
        <Svg source={phoneSvg(mood, await read($, pats))} alt={SAYS[mood]} isInteractive />
        <Box gap={1}>
          <Button
            key="hop"
            label="Hop"
            onPress={async () => {
              await update($, isAsleep, () => false)
              await update($, pats, last => (last % 1000) + 1)
            }}
          />
          <Button key="sleep" label={isNapping ? 'Wake' : 'Sleep'} onPress={() => update($, isAsleep, last => !last)} />
        </Box>
      </Box>
    )
  })

  on('ui.render', { component: 'BesidePrompt' }, async ($, e, next) => {
    if (e.surface !== 'terminal' && e.surface !== 'desktop') return next(e)

    const { maxColumns, floatRows, floatColumns } = e.props
    if (floatRows < 4 || floatColumns < WIDTH) return next(e)

    // The desktop counts the whole chat pane; the message box lies between two gutters.
    const isDesktop = e.surface === 'desktop'
    const width = isDesktop ? Math.max(WIDTH, Math.floor(floatColumns - 2 * maxColumns - 3)) : Math.floor(floatColumns)

    const height = Math.max(HEIGHT, Math.floor(floatRows))
    // It walks on the box alone, but may be thrown across the whole pane.
    const gutter = Math.max(0, (floatColumns - width) / 2)
    const columns = width + 2 * gutter

    // The pane's rows, less the message box, the title bar and the figure itself. In a pane too low for all
    // the rows of a float, its region ends at the top already.
    const isLow = floatRows < FLOAT
    const pane = ((e.viewport?.rows ?? 40) + 0.5) * CODE_ROW
    const high = isLow ? height - HEAD : Math.max(height, Math.floor((pane - BOX) / ROW - HEAD))

    const { Box, Client } = $.ui.resolve(e)
    if (await read($, isOff)) return <Box width={0} />
    const { isBusy, activity } = await read($, work)
    const props: BuddyProps = {
      isWorking: e.props.isWorking || isBusy,
      activity,
      touch: await read($, touch),
      isTerminal: !isDesktop,
      width,
      gutter,
      height,
      high,
      hasSky: isDesktop && !(await read($, noSky)),
      round: await read($, round),
      hop: await read($, hop),
      isAsleep: await read($, isAsleep),
      isWinter: isWinter(),
      bounce: bounceOf(await read($, bounce)),
      heard: (await read($, lift)).grab,
    }

    // The figure takes no room of its own: it stands on the prompt's top edge.
    return (
      <Box width={0}>
        <Box position="absolute" anchor="above" right={-gutter} width={columns} height={height}>
          <Client key="buddy" module="./buddy.tsx" props={props} width={columns} height={height} />
        </Box>
      </Box>
    )
  })
}
