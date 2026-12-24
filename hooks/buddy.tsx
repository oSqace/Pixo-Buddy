import type { ClientModule, ClientSurface } from 'claude-code'

import type { Activity, BuddyProps } from '../types'
import { building, BUILT, WAITING } from './build'
import { bounceOf, catchOf, caught, drag, drift, FIRM, grab, hop, launch, release, settle, slip, softOf, spotOf, STEP_MS, wobbling } from './air'
import type { Air, Jelly, Room } from './air'
import { deskShapes, fitting, idleShapes, older, quake, wind } from './effects'
import type { Effect } from './effects'
import { parachute, snow } from './extra'
import { clock, expectWord, newTurns, pacer, SOFT, takeTurns } from './turns'
import type { Turns } from './turns'
import { guestsIn } from './friends'
import { BUBBLE, HOPPING, napAt, napping, nextPlan, placeAt, restAt, trickAt, viewOfPlan } from './idle'
import type { Plan } from './idle'
import { HEIGHT, FUR, rect, WIDTH } from './pixels'
import type { Shape } from './pixels'
import { between, cut, shapesOf, STILL, tween } from './scene'
import type { View } from './scene'
import { BURN, butterfly, FLUTTER, flutter, sweat, sweatOf } from './sparkle'
import type { Butterfly } from './sparkle'
import { comet, crumbs, CRUMBLING, dizzy, HOT } from './wild'
import type { Crumb } from './wild'
import { isDeskRight, working } from './work'

// The scenes count in ticks of 150 ms; between two of them the picture glides.
const TICK_MS = 150
// The app has no faster timer; each picture is drawn between two ticks, or two steps of a flight, just where it is due.
const FRAME_MS = 16
const QUIET_AFTER = 60_000 / FRAME_MS // frames without you or work: a minute

/** After a flight it stands for two seconds, and only then builds its desk again. */
const BREATHER = 13 - WAITING

type Live = {
  tick: number
  /** Milliseconds since the tick, and since the last step of a flight. */
  sinceTick: number
  sinceStep: number
  /** Frames so far: slow scenes are drawn on every other. */
  frames: number
  /** What it is at while there is no work. */
  plan: Plan
  /** Where its desk stands. */
  place: number
  workSince: number
  /** Since when it is at its desk: after a flight it begins anew. */
  deskSince: number
  /** Who visits it at its desk next. */
  guest: number
  /** Who draws it: the backdrop or this one. */
  turns: Turns
  /** It has slipped out of the hand, and sets off as soon as the backdrop knows. */
  isSlipping: boolean
  /** For how many steps of its flight it has been in its own region. */
  inside: number
  /** While it is off the ground. */
  air: Air | null
  /** How it looked a step ago, and how its jelly was then. */
  was: View
  wasJelly: Jelly
  /** Where on the bar it was taken from. */
  home: number
  /** Where the hand was last, in the region, and for how many steps it has been out of the window. */
  hand: { x: number; y: number }
  out: number
  /** What still jiggles after it has landed. */
  jelly: Jelly
  /** What is still seen of its last hits, of your mouse on it and of work done; and steps until the next heart. */
  effects: Effect[]
  heartIn: number
  /** The tick of its last idea. */
  ideaAt: number
  /** The butterfly on its way, and steps until the next. */
  fly: Butterfly | null
  flyIn: number
  /** The sparkles it loses while it is carried. */
  crumbs: Crumb[]
  /** For how many steps it has been shaken wildly, and for how many more its head goes round. */
  shaken: number
  dizzy: number
  /** The hardest hit since it was let go. */
  hardest: number
  /** How high it has been since then, how often it has bounced, and for how many steps its parachute is open. */
  peak: number
  bounces: number
  chute: number
  /** You have picked it up although it was sent to sleep, and the mod does not know yet. */
  isWoken: boolean
  /** What its screen shows, and the tick since. */
  shown: Activity
  shownSince: number
  /** Frames since you or Claude last did anything. */
  quiet: number
  props: BuddyProps
  /** How high it may fly now. It stays the same while it does, as the backdrop reckons with it too. */
  high: number
  /** How high it may fly at least, as the pointer has been that far up. */
  reach: number
  /** The room the backdrop was last told of. */
  told: string
  drawn: string
  /** Pictures asked for so far. */
  asked: number
}

// One record per drawn figure: the surface object stays the same across redraws.
const lives = new WeakMap<object, Live>()

/** How far left it may go. */
const farOf = (width: number) => width - 13.5

/** Where it may be carried and thrown: with its head in the region, or on up where the backdrop draws it. */
const roomOf = ({ air, props: { width, gutter, height, hasSky, bounce }, high }: Live, isStill: boolean): Room => {
  const isSky = hasSky && !isStill && air?.isShow !== true

  return { far: farOf(width), gutter, high: isSky ? high : height - HEIGHT + 5, edge: isSky ? 4 : 1.5, bounce }
}

/** How high it can be with all of it in the bar's rows; in December its hat needs some of them. */
const lineOf = ({ height, isWinter }: Live['props']) => height - HEIGHT + 5 - (isWinter ? 0.8 : 0)

/** Whether it is high up or at the edges, where the app would cut it. */
const isBeyond = ({ props }: Live, { place, up }: { place: number; up: number }) =>
  up > lineOf(props) || place > props.gutter - 1 || place < 1 - farOf(props.width) - props.gutter

/** Whether the backdrop draws it, all of it: it is there or here, never both. */
const isInSky = (live: Live, view: View, isStill: boolean) => {
  if (!live.props.hasSky || isStill) return false
  if (live.turns.share !== 'both') return live.turns.share === 'sky'

  return live.air !== null && live.air.isShow !== true && isBeyond(live, view)
}

/** It was picked up or let go: who draws it from now on until that is heard. */
const handOver = (live: Live, isHeld: boolean, share: Turns['share'], isSoft = false) => {
  if (live.props.hasSky && !live.props.isTerminal) expectWord(live.turns, live.props.heard, isHeld, share, isSoft)
}

type Word = { isHeld: boolean; x: number; y: number; speedX: number; speedUp: number }

/** Tells the backdrop that it is picked up, or let go. */
const tell = (surface: ClientSurface, { props: { width, gutter, height, isTerminal }, high }: Live, word: Word) => {
  if (!isTerminal) surface.post({ ...word, width, gutter, rows: height, high })
}

/** Let go: where, and five times its speed. */
const thrown = (air: Air, room: Room): Word => ({ isHeld: false, ...spotOf(air, room), speedX: air.speed.x * 5, speedUp: air.speed.up * 5 })

/** What a value of the backdrop can hold. */
const within16 = (n: number) => Math.max(-16, Math.min(16, n))

/**
 * Picked up: what to add to the pointer to get its place and height. In place of a speed, where the pointer is
 * across the whole region, from -16 at its left edge to 16 at its right one, and how high the figure is, less 8:
 * the backdrop learns from it where the bar is, as the app may name another box than the message box.
 */
const taken = (place: number, up: number, x: number, y: number, { width, gutter }: BuddyProps): Word => {
  const half = Math.round(gutter * 2) / 2

  return {
    isHeld: true,
    x: place - x,
    y: up - y,
    speedX: within16(((x + width + half) / (width + 2 * half)) * 32 - 16),
    speedUp: within16(up - 8),
  }
}

/** Tells it the room ahead of a press, so that it keeps to the pane from the first moment on. */
const tellRoom = (surface: ClientSurface, live: Live) => {
  const { width, gutter, height, high, isTerminal, hasSky } = live.props
  const told = [width, gutter, height, high].join(' ')
  if (isTerminal || !hasSky || live.air !== null || told === live.told) return
  live.told = told
  surface.post({ width, gutter, rows: height, high })
}

/** The title bar and the figure under it, in rows: a pointer in the window is at most so far above its highest. */
const HEAD = 5.7

/** Where it stands now, at its desk or not. */
const standing = (live: Live) =>
  live.props.isWorking ? live.place : placeAt(live.plan, live.tick + live.sinceTick / TICK_MS)

/** Sets it down where it is; there it goes on, and there its desk stands. */
const land = (live: Live) => {
  if (live.air === null) return
  live.place = Math.min(0, Math.max(-farOf(live.props.width), live.air.place))
  live.plan = restAt(live.place, live.tick)
  const { swing, swingSpeed, belly, bellySpeed, stretch, stretchSpeed } = live.air
  live.jelly = { ...FIRM, swing, swingSpeed, belly, bellySpeed, stretch, stretchSpeed }
  live.wasJelly = { ...live.jelly }
  live.air = null
  live.deskSince = live.tick + BREATHER
}

/** Its desk is gone, and with it whoever was there: next time it is another's turn. */
const leaveDesk = (live: Live) => {
  live.guest += guestsIn(live.tick - live.deskSince)
}

/** The middle of the figure in the region where the bar ends. */
const middleOf = ({ width, gutter }: BuddyProps) => width + gutter - WIDTH + 33

/** Whether the hand is out of the window, as far as that can be told from here: beside or below it, or far above. */
const isOut = ({ hand, props: { width, gutter, height, high } }: Live) =>
  // To the left there may be the sidebar, below the bar is the message box, and the pane may be higher than told.
  hand.x > width + 2 * gutter + 2.5 || hand.x < -12 || hand.y > height + 9 || height - hand.y > high + HEAD + 22

/** All but clear, yet it takes the mouse, which goes through what is not painted. */
const GLASS = '#00000003'

/** What catches a press near it while it flies: a pane of glass around it, cut at the region's edges. */
const glassOf = ({ air, props }: Live): Shape[] => {
  if (air === null || air.isHeld || props.isTerminal) return []
  const { x, y } = catchOf(air)
  const middle = middleOf(props) + air.place
  const height = props.height - 1.5 - air.up
  const left = Math.max(0, middle - x)
  const right = Math.min(props.width + 2 * props.gutter, middle + x)
  const top = Math.max(0, height - y)
  const bottom = Math.min(props.height, height + y)

  return right > left && bottom > top ? [rect(left, top, right - left, bottom - top, GLASS)] : []
}

/** Its screen stays for so many ticks at least, so that one can see what it shows. */
const SHOWN = 9

/** Walking and tricks are drawn at every moment anew, not between two ticks. */
const isLively = ({ kind }: Plan) => kind === 'walk' || kind === 'trick'

/** It works, but its desk does not stand yet. */
const isBuilding = ({ tick, deskSince, props }: Live) => props.isWorking && tick - deskSince < BUILT

/** Something happened: a nap ends. */
const rouse = (live: Live) => {
  live.quiet = 0
  if (live.plan.kind === 'nap' && !live.plan.isDeep) live.plan = restAt(live.plan.to, live.tick)
}

/** You wake it: the alarm rings, and it hops up. */
const ring = (live: Live) => {
  const place = live.plan.to
  live.plan = trickAt(place, live.tick + 3, HOPPING)
  if (live.props.isTerminal) return
  add(live, { kind: 'alarm', side: place < -farOf(live.props.width) / 2 ? 'right' : 'left', x: middleOf(live.props) + place, y: live.props.height - 0.1, power: 1, seed: 0 })
}

/** Off to bed when it was told to, whatever it was at, and up again. */
const mindSleep = (live: Live) => {
  const { isAsleep, isWorking } = live.props
  if (!isAsleep) live.isWoken = false
  if (isWorking || live.air !== null) return
  const isDue = isAsleep && !live.isWoken
  if (isDue && !live.plan.isDeep) live.plan = { ...napAt(standing(live), live.tick, 1_000_000_000), isDeep: true }
  if (!isDue && live.plan.isDeep) ring(live)
}

const viewOf = (live: Live, isNext: boolean): View => {
  const { props, plan, place, deskSince } = live
  const tick = live.tick + (isNext ? 1 : 0)
  if (props.isWorking) {
    return { ...working(tick - deskSince, live.shown, isDeskRight(place, props.width), tick - live.shownSince), place }
  }

  return viewOfPlan(plan, tick, plan.to < -farOf(props.width) / 2)
}

/** How far it is from the edges of its region. */
const freeOf = ({ width, gutter }: BuddyProps, place: number) => ({
  freeLeft: place + farOf(width) + gutter + 1.5,
  freeRight: gutter + 2 - place,
})

/** Whether its jelly is quite still. */
const isFirm = (jelly: Jelly) => Object.values(jelly).every(one => one === 0)

/** The jelly between two steps. */
const jellyOf = ({ wasJelly, jelly, sinceStep }: Live): Jelly => {
  const share = sinceStep / STEP_MS
  const now = { ...jelly }
  for (const key of Object.keys(now) as (keyof Jelly)[]) now[key] = wasJelly[key] + (jelly[key] - wasJelly[key]) * share

  return now
}

const pictureOf = (live: Live, isStill: boolean): View => ({ ...postureOf(live, isStill), isWinter: live.props.isWinter, tail: isStill || live.air !== null ? 0 : wagOf(live) })

/** Its tail wags while it works or walks, twitches in its sleep, and at rest moves now and then. */
const wagOf = ({ props, plan, tick, sinceTick }: Live) => {
  const isBusy = props.isWorking || plan.kind === 'walk' || plan.kind === 'trick'
  const at = tick + (isBusy ? sinceTick / TICK_MS : 0)
  const much = isBusy ? 1 : Math.min(1, Math.max(0, Math.sin(at * 0.07) * 4 - (plan.kind === 'nap' ? 3.5 : 2.5)))

  return Math.round(Math.sin(at * (isBusy ? 0.45 : 0.8)) * much * 50) / 50
}

const postureOf = (live: Live, isStill: boolean): View => {
  const { air, props } = live
  // With less motion asked for, it stays where you put it, in one picture for each scene.
  if (isStill) {
    const place = air?.place ?? standing(live)
    if (air !== null) return { ...STILL, place, up: air.up, eyes: 'wide' }
    if (props.isWorking && live.tick - live.deskSince < WAITING) return { ...STILL, place }
    if (props.isWorking) return { ...working(60, live.shown, isDeskRight(place, props.width)), place }

    return live.plan.kind === 'nap' ? napping(45, place) : { ...STILL, place }
  }
  if (air !== null) {
    const next = wobbling(air)
    const view = between(live.was, next, live.sinceStep / STEP_MS)
    // In the hand it is right where that is.
    if (air.isHeld) Object.assign(view, { place: next.place, up: next.up })
    // Until the backdrop has heard of it, it goes no further than its own region.
    if (live.turns.share === 'bar' && props.hasSky) {
      view.place = Math.max(1 - farOf(props.width) - props.gutter, Math.min(props.gutter - 1, view.place))
      view.up = Math.min(lineOf(props), view.up)
    }

    return { ...view, ...freeOf(props, view.place) }
  }
  const now = viewOf(live, false)
  const isFluid = isBuilding(live) || (!props.isWorking && isLively(live.plan))
  const exact = live.tick + live.sinceTick / TICK_MS
  const moment = !isFluid ? now : props.isWorking ? { ...building(exact - live.deskSince, isDeskRight(live.place, props.width)), place: live.place } : viewOfPlan(live.plan, exact, live.plan.to < -farOf(props.width) / 2)
  const view = isFluid ? { ...moment, ...freeOf(props, moment.place) } : live.sinceTick === 0 ? now : tween(now, viewOf(live, true), live.sinceTick / TICK_MS)
  if (isFirm(live.jelly) && isFirm(live.wasJelly)) return watching(live, view)
  const soft = softOf(jellyOf(live), 1)

  return { ...view, ...soft, ...freeOf(props, view.place), look: view.look + soft.belly * 0.3 }
}

/** Steps from one butterfly to the next: 20 to 60 seconds. */
const pause = () => Math.round((20_000 + Math.random() * 40_000) / STEP_MS)

/** While it rests its eyes follow the butterfly. */
const watching = ({ fly, plan, props, sinceStep }: Live, view: View): View => {
  if (fly === null || props.isWorking || plan.kind !== 'rest') return view
  const { x, light } = flutter(fly, fly.age + sinceStep / STEP_MS)
  const aside = (x - middleOf(props) - view.place) / 5

  return { ...view, look: view.look * (1 - light) + Math.max(-1, Math.min(1, aside)) * 0.85 * light }
}

/** So many parts its effects may have at most: with the figure, its desk and the wind that makes some 500 in all. */
const MOST = 320
/** Short numbers, as each picture goes to the app as text: less than a tenth of a pixel is not seen. */
const short = (n: number) => Math.round(n * 100) / 100

/** One more, `wait` steps from now; only so many are seen at once. */
const add = (live: Live, effect: Omit<Effect, 'age'>, wait = 0) => {
  live.effects = [...live.effects.slice(-9), { ...effect, age: -wait }]
}

/** All that goes with the figure, behind and before it, cut at the region's edges. */
const extrasOf = (live: Live, view: View, isStill: boolean): { behind: Shape[]; front: Shape[] } => {
  const { air, props, plan, effects, sinceStep } = live
  if (isStill) return { behind: [], front: [] }
  const columns = props.width + 2 * props.gutter
  const middle = middleOf(props)
  const ground = props.height - 0.1
  const { behind, front } = fitting(effects, sinceStep / STEP_MS, MOST)
  if (props.isWinter) behind.push(...snow(columns, props.height, live.tick + live.sinceTick / TICK_MS))
  if (air !== null) {
    if (air.isHeld && !isInSky(live, view, isStill)) front.push(...sweat(middle + view.place, props.height - 1.55 - view.up, sweatOf(air.swing, air.swingSpeed), air.age + sinceStep / STEP_MS))
    const isHot = props.bounce >= HOT && Math.hypot(air.speed.x, air.speed.up * 2) > 2
    if (!air.isHeld && isHot && !isInSky(live, view, isStill)) behind.push(...comet(middle + view.place, props.height - 1.55 - view.up, air.speed.x, air.speed.up, air.age + sinceStep / STEP_MS))
    if (!air.isHeld && !isHot && !isInSky(live, view, isStill)) behind.push(...wind(middle + view.place, props.height - 1.55 - view.up, air.speed.x, air.speed.up, air.age + sinceStep / STEP_MS))
    if (live.chute > 0) behind.push(...parachute(middle + view.place, props.height - 3 - view.up, Math.min(1, (live.chute + sinceStep / STEP_MS) / 9), live.chute + sinceStep / STEP_MS))
  } else {
    const tick = live.tick + live.sinceTick / TICK_MS
    if (isBuilding(live)) {
      // No light, steam or sparks before it stands.
    } else if (props.isWorking) {
      const desk = deskShapes(tick - live.deskSince, live.shown, isDeskRight(live.place, props.width), isFirm(live.jelly) && isFirm(live.wasJelly), live.guest)
      const put = (one: Shape) => ({ ...one, x: one.x + middle - 33 + live.place, y: one.y + props.height - HEIGHT })
      behind.push(...desk.behind.map(put))
      front.push(...desk.front.map(put))
    } else front.push(...idleShapes(plan, tick, middle, ground, plan.to < -farOf(props.width) / 2))
  }
  front.push(...crumbs(live.crumbs, sinceStep / STEP_MS))
  if (air === null && live.dizzy > 0) front.push(...dizzy(middle + view.place, props.height - 3, sinceStep / STEP_MS - live.dizzy, live.dizzy))
  if (live.fly !== null) front.push(...butterfly(live.fly, live.fly.age + sinceStep / STEP_MS, props.height - 3))
  const within = (all: Shape[]) => all.flatMap(one => cut(one, columns, props.height))

  return { behind: within(behind), front: within(front) }
}

/** Something moves at every step. */
const isBusyWith = ({ effects, fly, crumbs: lost, dizzy: left }: Live) => effects.length > 0 || fly !== null || lost.length > 0 || left > 0

/** All that is seen of it, to tell whether that has changed. */
const seenOf = (live: Live, view: View) => JSON.stringify([view, live.effects, live.fly, live.crumbs, live.dizzy, isBusyWith(live) ? live.sinceStep : 0, live.props.isWinter || live.props.isWorking || live.plan.kind !== 'rest' ? live.sinceTick : 0, live.chute])

const wake = (surface: ClientSurface, props: BuddyProps): Live => {
  const live: Live = {
    tick: 1,
    sinceTick: 0,
    sinceStep: 0,
    frames: 0,
    plan: restAt(0, 1),
    place: 0,
    workSince: 1,
    deskSince: 1,
    guest: Math.floor(Math.random() * 8),
    turns: newTurns(),
    air: null,
    was: STILL,
    wasJelly: { ...FIRM },
    home: 0,
    hand: { x: 0, y: 0 },
    out: 0,
    jelly: { ...FIRM },
    effects: [],
    heartIn: 0,
    ideaAt: -99,
    fly: null,
    flyIn: pause(),
    crumbs: [],
    shaken: 0,
    dizzy: 0,
    hardest: 0,
    peak: 0,
    bounces: 0,
    chute: 0,
    inside: 0,
    isSlipping: false,
    isWoken: false,
    shown: props.activity,
    shownSince: 1,
    quiet: 0,
    props,
    high: props.high,
    reach: 0,
    told: '',
    drawn: '',
    asked: 0,
  }
  const redraw = () => {
    if (seenOf(live, pictureOf(live, surface.isMotionReduced)) !== live.drawn) {
      live.asked += 1
      surface.setState(live.asked)
    }
  }

  const pace = pacer(FRAME_MS, clock)

  /** The flight begins now, whatever time it is behind: the backdrop counts from here too. */
  const startFlight = () => {
    pace.skip()
    live.sinceStep = 0
  }

  /** Lets go of it: it flies on, and the backdrop hears of it, or if the pointer did it, sees that at once. */
  const letGo = (air: Air, how: 'seen' | 'missed' | 'lost') => {
    const isSeen = how === 'seen'
    live.high = Math.floor(live.high)
    const room = roomOf(live, surface.isMotionReduced)
    const { share, heardFor } = live.turns
    const isSoft = !isBeyond(live, air) && Math.hypot(air.speed.x, air.speed.up * 2) < SOFT
    const isTheirs = share === 'both' ? isSeen || isBeyond(live, air) : isSeen && heardFor > 0
    release(air, room)
    live.was = wobbling(air)
    tell(surface, live, thrown(air, room))
    handOver(live, false, !isTheirs ? 'bar' : isSoft ? 'both' : 'sky', isSoft)
    if (how === 'lost') live.isSlipping = true
    else {
      launch(air, live.props.bounce)
      startFlight()
    }
    live.hardest = 0
    live.peak = air.up
    live.bounces = 0
    live.chute = 0
    live.dizzy = live.shaken > 24 ? 200 : 0
    live.shaken = 0
    // Let go with a swing: the ring of its boom. Higher up the backdrop draws it.
    const { height, hasSky, isTerminal } = live.props
    if (Math.hypot(air.speed.x, air.speed.up * 2) > 1.8 && !surface.isMotionReduced && !isTerminal && (air.up <= height - 3 || !hasSky)) {
      add(live, { kind: 'boom', x: middleOf(live.props) + air.place, y: height - 1.55 - air.up, power: 1, seed: 0 })
    }
  }

  const scene = (passed: number) => {
    tellRoom(surface, live)
    mindSleep(live)
    const { isWorking, width } = live.props
    if (isWorking) live.quiet = 0
    else live.quiet += 1
    const isQuiet = live.quiet > QUIET_AFTER

    // Behind another window it holds still, and after a while sleeps; work goes on.
    if (!surface.isWindowFocused && !isWorking && live.air === null) {
      if (isQuiet && live.plan.kind === 'rest') live.plan = napAt(live.plan.to, live.tick - 45, 200)

      return
    }

    live.sinceTick += Math.min(passed, TICK_MS)
    if (live.sinceTick >= TICK_MS) {
      live.sinceTick -= TICK_MS
      live.tick += 1
      if (live.shown !== live.props.activity && live.tick - live.shownSince >= SHOWN) {
        // It has thought, and now it knows.
        if (live.shown === 'think' && isWorking && !isBuilding(live) && live.air === null && live.tick - live.ideaAt >= 60 && !surface.isMotionReduced && !live.props.isTerminal) {
          live.ideaAt = live.tick
          add(live, { kind: 'bulb', x: middleOf(live.props) + live.place, y: live.props.height - 3, power: 1, seed: live.tick })
        }
        live.shown = live.props.activity
        live.shownSince = live.tick
      }
      if (!isWorking && live.air === null && live.tick - live.plan.since >= live.plan.ticks) {
        const next = nextPlan(live.plan, live.tick, farOf(width), isQuiet)
        live.plan = surface.isMotionReduced && next.kind !== 'nap' ? restAt(live.plan.to, live.tick) : next
      }
    }
  }
  const step = () => {
    takeTurns(live.turns, live.props.heard, live.air?.isHeld === true)
    if (live.effects.length > 0) live.effects = older(live.effects)
    live.heartIn = Math.max(0, live.heartIn - 1)
    if (live.air === null) live.dizzy = Math.max(0, live.dizzy - 1)
    if (live.crumbs.length > 0) live.crumbs = live.crumbs.filter(one => one.age < CRUMBLING - 1).map(one => ({ ...one, age: one.age + 1 }))
    if (live.fly !== null) {
      live.fly = live.fly.age < FLUTTER - 1 ? { ...live.fly, age: live.fly.age + 1 } : null
      if (live.fly === null) live.flyIn = pause()
    } else if (live.flyIn > 0) {
      live.flyIn -= 1
    } else if (surface.isWindowFocused && !live.props.isWorking && live.air === null && live.plan.kind !== 'nap' && !surface.isMotionReduced && !live.props.isTerminal) {
      live.fly = { from: middleOf(live.props) + standing(live), way: Math.random() < 0.5 ? 1 : -1, age: 0 }
    }
    if (live.air === null) {
      live.wasJelly = surface.isMotionReduced ? { ...FIRM } : { ...live.jelly }
      if (surface.isMotionReduced) live.jelly = { ...FIRM }
      else settle(live.jelly)

      return
    }
    // A button let go of in another window is never heard of here.
    if (!surface.isWindowFocused && live.air.isHeld) letGo(live.air, 'lost')
    // Pressed against the edge for a moment, it slips out of a hand that has left the window, and goes home.
    live.out = live.air.isHeld && isOut(live) ? live.out + 1 : 0
    if (live.out > 12) {
      live.high = Math.floor(live.high)
      const room = roomOf(live, surface.isMotionReduced)
      const isTheirs = live.turns.share === 'both' && isBeyond(live, live.air)
      release(live.air, room)
      slip(live.air, live.home, live.props.bounce)
      tell(surface, live, thrown(live.air, room))
      handOver(live, false, isTheirs ? 'sky' : 'bar')
      live.isSlipping = true
    }
    if (live.isSlipping) {
      // The backdrop sees nothing of that: only when it has heard do both set off, together.
      if (live.turns.said !== null && live.turns.heardFor === 0) return
      live.isSlipping = false
      launch(live.air, live.props.bounce)
      startFlight()
    }
    live.was = wobbling(live.air)
    const from = { place: live.air.place, up: live.air.up }
    // From high up a parachute opens now and then, over its own rows, where only this figure is seen, and only where
    // the backdrop's, which knows nothing of it, is gone by then, and will not come up again or reach an edge.
    if (!live.air.isHeld && live.air.isShow !== true && live.turns.share === 'both') {
      const { up: high, place: aside, speed: { up: rise, x: slide } } = live.air
      live.peak = Math.max(live.peak, high)
      live.inside = isBeyond(live, live.air) ? 0 : live.inside + 1
      if (live.chute > 0) {
        live.chute += 1
        live.air.speed.up += (-0.15 - rise) * 0.3
        live.air.speed.x *= 0.95
      } else if (live.peak > 12 && live.inside > 5 && high < 8 && high > 3 && rise < -0.3 && !surface.isMotionReduced && !live.props.isTerminal) {
        const goal = aside + slide * 50
        const isClear = Math.min(aside, goal) > 4 - farOf(live.props.width) - live.props.gutter && Math.max(aside, goal) < live.props.gutter - 4
        const isLucky = Math.random() < 0.4
        // One chance to a flight.
        live.peak = -1000
        if (isClear && isLucky && live.props.bounce <= 60) live.chute = 1
      }
    }
    const fall = live.air.isHeld ? 0 : -live.air.speed.up
    const before = live.air.speed.x
    const room = roomOf(live, surface.isMotionReduced)
    const isUp = drift(live.air, room)
    // It hits the bar hard enough to raise dust.
    const { place, up, speed } = live.air
    if (live.air.isHeld && !surface.isMotionReduced && !live.props.isTerminal) {
      live.shaken = Math.max(0, live.shaken + (sweatOf(live.air.swing, live.air.swingSpeed) > 0.3 ? 1 : -0.25))
      // Carried along it loses sparkles.
      if (Math.hypot(speed.x, speed.up * 2) > 0.35 && live.air.age % 2 === 0) {
        live.crumbs = [...live.crumbs.slice(-15), { x: middleOf(live.props) + from.place, y: live.props.height - 1.55 - from.up, age: 0, seed: live.frames % 1000 }]
      }
    }
    const isKnocked = !live.air.isHeld && ((fall > 0.25 && up === 0) || (Math.abs(before) > 0.3 && before * speed.x < 0) || (fall < -0.2 && speed.up < 0 && up >= room.high))
    if (isKnocked && live.air.isShow !== true) {
      live.bounces += 1
      const { height: rows, isTerminal: isPlain } = live.props
      if (live.bounces > 1 && !surface.isMotionReduced && !isPlain && up < rows - 3) {
        live.effects = live.effects.filter(one => one.kind !== 'combo')
        const columns = live.props.width + 2 * live.props.gutter
        add(live, { kind: 'combo', x: Math.max(4, Math.min(columns - 4, middleOf(live.props) + place)), y: Math.max(1.6, rows - 6.2 - up), power: Math.min(99, live.bounces), seed: 0 })
      }
    }
    if (!live.air.isHeld && up === 0) live.hardest = Math.max(live.hardest, fall)
    if (fall > 0.2 && up === 0 && !surface.isMotionReduced && !live.props.isTerminal && place < 1 && place > -farOf(live.props.width) - 1) {
      const hit = { x: middleOf(live.props) + place, y: live.props.height - 0.1, power: Math.min(1.5, 0.35 + fall * 1.1), seed: Math.round(place * 10) }
      add(live, { kind: 'hit', ...hit })
      // Lightning at the two highest levels.
      if (live.props.bounce >= bounceOf(9) && hit.power > 0.9) add(live, { kind: 'bolt', ...hit })
    }
    // Sparks fly where it hits another side; higher up the backdrop draws them.
    const { width, gutter, height, hasSky, isTerminal } = live.props
    if (!live.air.isHeld && !surface.isMotionReduced && !isTerminal && (up <= height - 3 || !hasSky || live.air.isShow === true)) {
      const seed = Math.round(up * 10 + place)
      if (Math.abs(before) > 0.5 && before * speed.x < 0 && (place >= gutter + 2 || place <= -room.far - gutter - (room.edge ?? 0))) {
        add(live, { kind: 'spark', side: before > 0 ? 'right' : 'left', x: before > 0 ? width + 2 * gutter : 0, y: height - 1.5 - up, power: Math.min(1, Math.abs(before) * 0.3), seed })
      }
      if (fall < -0.35 && up >= room.high) {
        add(live, { kind: 'spark', side: 'ceiling', x: middleOf(live.props) + place, y: Math.max(0, height - 3 - up), power: Math.min(1, -fall * 0.5), seed })
      }
    }
    if (!isUp || (surface.isMotionReduced && !live.air.isHeld)) {
      // Set down softly: flowers.
      if (live.hardest < 0.6 && live.air.isShow !== true && !surface.isMotionReduced && !live.props.isTerminal && !live.props.isWorking) {
        add(live, { kind: 'flowers', x: middleOf(live.props) + place, y: live.props.height - 0.1, power: 1, seed: live.frames % 1000 })
      }
      land(live)
    }
  }
  surface.every(FRAME_MS, () => {
    const passed = pace.beat()
    if (passed === 0) return
    scene(passed)
    live.sinceStep += passed
    while (live.sinceStep >= STEP_MS) {
      live.sinceStep -= STEP_MS
      step()
    }
    live.frames += 1
    // Typing and sleeping go on for long and are slow: half the pictures do, and at rest, when only snow falls, a
    // third. Flying and walking get them all.
    const isFast = live.air !== null || !isFirm(live.wasJelly) || isBusyWith(live) || isBuilding(live) || (!live.props.isWorking && live.plan.kind !== 'rest')
    const isResting = !live.props.isWorking && live.plan.kind === 'rest'
    if (isFast || live.frames % (isResting ? 3 : 2) === 0) redraw()
  })
  // The mouse on it ends a nap, and the left button picks it up and carries it.
  surface.onPointer(event => {
    const { type, button } = event
    const x = event.fine?.x ?? event.x + 0.5
    const y = event.fine?.y ?? event.y + 0.5
    const { width, gutter, height } = live.props
    const { air } = live
    const place = air?.place ?? standing(live)
    const up = air?.up ?? 0
    // Where it would be with the pointer on its middle.
    const at = { place: x - middleOf(live.props), up: height - 1.5 - y }
    const near = air === null ? { x: 5.5, y: 2.2 } : catchOf(air)
    const isOnIt = Math.abs(at.place - place) < near.x && Math.abs(at.up - up) < near.y
    live.hand = { x, y }

    if (isOnIt && type === 'move' && air === null && live.plan.kind === 'nap' && !live.plan.isDeep && !live.props.isWorking && !surface.isMotionReduced) ring(live)
    if (isOnIt && (type === 'move' || type === 'down')) rouse(live)
    // Your mouse on it makes it happy.
    if (isOnIt && type === 'move' && air === null && live.heartIn === 0 && !surface.isMotionReduced && !live.props.isTerminal) {
      live.heartIn = 9
      add(live, { kind: 'heart', x: middleOf(live.props) + place, y: height - 3, power: 1, seed: live.frames })
    }
    if (air?.isHeld) {
      if (type === 'move' && button === 'left') {
        // The mod may have heard of another height by now, or not yet: then the hand itself shows that there is more.
        live.reach = Math.max(live.reach, height - y - HEAD)
        live.high = Math.max(live.props.high, Math.min(live.props.high + 20, live.reach))
        drag(air, x, y, roomOf(live, surface.isMotionReduced))
      }
      // A move without the button: its release was missed.
      if (type === 'up' || (type === 'move' && button === undefined)) letGo(air, type === 'up' ? 'seen' : 'missed')
    } else if (type === 'down' && button === 'left' && isOnIt) {
      if (air === null) live.home = place
      if (air === null && live.props.isWorking) leaveDesk(live)
      live.shaken = 0
      live.dizzy = 0
      if (live.props.isAsleep && !live.isWoken) {
        live.isWoken = true
        surface.post({ isAwake: true })
      }
      const from = air === null ? { place, up } : caught(air, at.place, at.up)
      live.air = grab(from.place, from.up, x, y)
      live.isSlipping = false
      live.was = wobbling(live.air)
      live.out = 0
      live.high = live.props.high
      live.reach = 0
      // The backdrop counts from the bar's right end and its top edge.
      tell(surface, live, taken(from.place, from.up, x - width - gutter, height - y, live.props))
      handOver(live, true, 'bar')
    }
    // A mouse may move a thousand times a second: the next picture is soon enough for that.
    if (type === 'down' || type === 'up') redraw()
  })

  return live
}

const follow = (live: Live, props: BuddyProps, isStill: boolean) => {
  if (live.props.round !== props.round) {
    live.air = null
    live.effects = []
    live.fly = null
    live.crumbs = []
    live.dizzy = 0
    live.jelly = { ...FIRM }
    live.wasJelly = { ...FIRM }
    live.place = 0
    live.plan = restAt(0, live.tick)
    live.told = ''
    live.turns = newTurns()
    live.isSlipping = false
    live.deskSince = live.tick
  }
  if (live.props.isWorking !== props.isWorking) {
    rouse(live)
    if (props.isWorking) {
      live.place = standing(live)
      live.workSince = live.tick
      live.deskSince = live.tick
      live.shown = props.activity
      live.shownSince = live.tick
    } else {
      live.plan = restAt(live.place, live.tick)
      const worked = live.tick - live.deskSince
      const side = isDeskRight(live.place, props.width) ? 'right' as const : 'left' as const
      // It folds up its desk, and the mouse runs off.
      if (!isStill && !props.isTerminal && live.air === null && worked > WAITING + 2) {
        const x = middleOf(props) + live.place
        const y = props.height - 0.1
        add(live, { kind: 'pack', side, x, y, power: 1, seed: worked })
        const guests = guestsIn(worked)
        if (guests > 0) add(live, { kind: 'guest', side, x: x + (side === 'right' ? 13 : -13), y, power: 1, seed: live.guest + guests - 1 })
      }
      if (live.air === null) leaveDesk(live)
      // Work of more than a moment is done: that calls for confetti.
      if (!isStill && !props.isTerminal && live.tick - live.workSince >= BUILT) {
        add(live, { kind: 'confetti', x: middleOf(props) + (live.air?.place ?? live.place), y: props.height - 0.1, power: 1, seed: live.tick })
      }
      // And for fireworks, more of them after a whole minute. By then the keys burn, and it puts them out.
      if (!isStill && !props.isTerminal && live.tick - live.workSince >= BUILT) {
        const middle = middleOf(props) + (live.air?.place ?? live.place)
        const columns = props.width + 2 * props.gutter
        const isLong = live.tick - live.workSince >= BURN
        if (isLong && live.air === null) add(live, { kind: 'foam', side: isDeskRight(live.place, props.width) ? 'right' : 'left', x: middle, y: props.height - 0.1, power: 1, seed: 0 }, 26)
        ;(isLong ? [-9, 8, -2, 12, -13] : [-9, 8, -2]).forEach((aside, i) => add(live, { kind: 'rocket', x: Math.max(7, Math.min(columns - 7, middle + aside)), y: props.height - 0.1, power: 1, seed: live.tick + i * 17 }, i * 16))
      }
    }
  }
  if (live.props.touch !== props.touch) rouse(live)
  if (live.props.width !== props.width) {
    // In a narrower window the way may end before its goal.
    const far = farOf(props.width)
    live.place = Math.max(live.place, -far)
    if (Math.min(live.plan.from, live.plan.to) < -far) {
      live.plan = restAt(Math.max(-far, placeAt(live.plan, live.tick)), live.tick)
    }
  }
  // Another level: it shows at once what that is like, unless you have it or have just thrown it.
  if (live.props.hop !== props.hop && !isStill && (live.air === null || live.air.isShow)) {
    const place = live.air?.place ?? standing(live)
    if (live.air === null) live.home = place
    rouse(live)
    live.air = hop(place, live.air?.up ?? 0, farOf(props.width), props.bounce)
    live.was = wobbling(live.air)
  }
  live.props = props
}

const Buddy: ClientModule<BuddyProps> = (props, surface) => {
  const live = lives.get(surface) ?? wake(surface, props)
  lives.set(surface, live)
  follow(live, props, surface.isMotionReduced)

  const { Box, Text } = surface.elements
  const { width, gutter, height } = props
  const columns = width + 2 * gutter
  const view = pictureOf(live, surface.isMotionReduced)
  live.drawn = seenOf(live, view)

  if (props.isTerminal) {
    // A terminal has whole cells only: block characters, and no desk.
    const left = Math.max(0, Math.round(width + gutter - WIDTH + 29 + view.place))
    const isAsleep = !props.isWorking && live.air === null && live.plan.kind === 'nap'
    const top = height - 3 - Math.round(view.up)
    const isKicking = view.kick > 0
    const rows = [
      view.eyes === 'closed' ? ' ▐█████▌ ' : ' ▐▛███▜▌ ',
      `${view.hand === 'left' || view.left > 0.5 ? '▝' : ' '}▜█████▛${view.hand === 'right' || view.right > 0.5 ? '▘' : '▞'}`,
      isKicking ? ' ▘▘   ▝▝ ' : '  ▘▘ ▝▝  ',
    ]
    const rising = ['o', 'O', '°'].map((glyph, i) => ({ glyph, up: (Math.floor(live.tick / 4) + i * 2) % 6 }))

    return (
      <Box width={columns} height={height}>
        {isAsleep &&
          rising.map(({ glyph, up }) => (
            <Box position="absolute" top={top - 1 - up} left={Math.min(columns - 1, left + 7 + (up % 2))}>
              <Text color={BUBBLE}>{glyph}</Text>
            </Box>
          ))}
        {top > 0 && (
          <Box position="absolute" top={top - 1} left={left}>
            <Text color={FUR}>{' ▟▖   ▗▙ '}</Text>
          </Box>
        )}
        <Box position="absolute" top={top} left={left} flexDirection="column">
          {rows.map(row => (
            <Text color={FUR}>{row}</Text>
          ))}
        </Box>
      </Box>
    )
  }

  const extras = extrasOf(live, view, surface.isMotionReduced)
  // After a hard hit all of it shakes, but for what you press on; high up it does not.
  const shaken = quake(live.effects, live.sinceStep / STEP_MS)
  const near = surface.isMotionReduced ? 0 : Math.max(0, 1 - view.up / 4)
  const shake = (all: Shape[]) =>
    near === 0 || (shaken.x === 0 && shaken.up === 0) ? all : all.flatMap(one => cut({ ...one, x: one.x + shaken.x * near, y: one.y - shaken.up * near }, columns, height))

  return (
    <Box width={columns} height={height}>
      {[...glassOf(live), ...shake([...extras.behind, ...(isInSky(live, view, surface.isMotionReduced) ? [] : shapesOf({ ...view, place: view.place - gutter }, columns, height)), ...extras.front])].map(one => (
        <Box
          position="absolute"
          left={short(one.x)}
          top={short(one.y)}
          width={short(one.w)}
          height={short(one.h)}
          backgroundColor={one.color}
        />
      ))}
    </Box>
  )
}

export default Buddy
