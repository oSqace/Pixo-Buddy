import { rect } from './pixels'
import type { Shape } from './pixels'
import { STILL } from './scene'
import type { View } from './scene'

export const BUBBLE = '#5fa8ea'
const SPEED = 0.9 // cells a tick: some six a second
const RAMP = 4 // ticks until it is at full speed, and again to stop

/** What it is at while there is no work, from which tick on and for how long. */
export type Plan = {
  kind: 'rest' | 'walk' | 'nap' | 'trick'
  /** Sent to sleep: only you wake it. */
  isDeep?: boolean
  /** Which of its tricks. */
  trick?: number
  /** Whether what goes with it is to its right. */
  isRight?: boolean
  since: number
  ticks: number
  from: number
  to: number
}

export const restAt = (place: number, since: number, ticks = 30): Plan => ({
  kind: 'rest',
  since,
  ticks,
  from: place,
  to: place,
})

export const napAt = (place: number, since: number, ticks: number): Plan => ({
  ...restAt(place, since, ticks),
  kind: 'nap',
})

/** A walk to anywhere on the bar, now and then right to one of its ends. */
const walkFrom = (from: number, since: number, far: number, random: () => number): Plan => {
  const pick = random()
  const wanted = pick < 0.25 ? -far : pick < 0.4 ? 0 : -random() * far
  // A few steps are no walk: then it crosses to the end farther away.
  const to = Math.abs(wanted - from) >= 8 ? wanted : from < -far / 2 ? 0 : -far

  return { kind: 'walk', since, ticks: Math.max(1, Math.ceil(Math.abs(to - from) / SPEED) + RAMP), from, to }
}

/** What it does now and then where it stands: `at` goes from 0 to 1, and with `much` it starts and ends standing still. */
const TRICKS: readonly { ticks: number; view: (at: number, age: number, much: number) => Partial<View> }[] = [
  // Has a good stretch, eyes shut.
  { ticks: 16, view: (at, _, much) => ({ stretch: 0.38 * much ** 2, left: much, right: much, eyes: at > 0.2 && at < 0.8 ? 'closed' : 'open' }) },
  // Waves at you.
  { ticks: 18, view: (_, age, much) => ({ right: Math.min(1, much * 1.6) * (0.65 + 0.5 * Math.sin(age * 2)), look: 0.3 * much, sway: -0.3 * much }) },
  // Hops three times, for joy.
  {
    ticks: 15,
    view: at => {
      const jump = Math.abs(Math.sin(at * 3 * Math.PI))

      return { dy: jump * 0.9, stretch: jump * 0.14, left: jump, right: jump, eyes: at > 0.05 && at < 0.95 ? 'wide' : 'open' }
    },
  },
  // Dances.
  {
    ticks: 28,
    view: (_, age, much) => {
      const beat = Math.sin(age * 1.3)

      return { sway: beat * 1.3 * much, dy: Math.abs(beat) * 0.25 * much, left: Math.max(0, beat) * much, right: Math.max(0, -beat) * much, look: -beat * 0.4 * much }
    },
  },
  // Looks about.
  { ticks: 22, view: at => ({ look: Math.sin(at * 2 * Math.PI) * 0.85, sway: -Math.sin(at * 2 * Math.PI) * 0.35 }) },
  // Sits down at a fire. Which way it looks the fire knows: see viewOfPlan.
  { ticks: 150, view: (at, age, much) => ({ stretch: -0.16 * Math.min(1, much * 5), sway: Math.sin(age * 0.12) * 0.25 * much, look: 0.6 * Math.min(1, much * 5), right: 0.35 * Math.min(1, much * 5), eyes: age % 34 > 31 ? 'closed' : 'open' }) },
]

export const trickAt = (place: number, since: number, trick: number, isRight = false): Plan => ({
  ...restAt(place, since, TRICKS[trick]?.ticks ?? 1),
  kind: 'trick',
  trick,
  isRight,
})
export const TRICK_COUNT = TRICKS.length
/** Hopping for joy, and the fire: that one only comes when all has been quiet for long. */
export const HOPPING = 2
export const CAMPING = 5
/** The trick that has music to it. */
export const DANCE = 3
/** Those that make it sparkle: stretching and hopping. */
export const SPARKLING: readonly number[] = [0, 2]

/** What comes after a plan: it rests after all else, and after a rest it walks or, sometimes, naps or does a trick. */
export const nextPlan = (
  last: Plan,
  since: number,
  far: number,
  isQuiet: boolean,
  random: () => number = Math.random,
): Plan => {
  if (last.kind !== 'rest') return restAt(last.to, since, 15 + Math.floor(random() * 35))
  const pick = random()
  if (isQuiet && pick < 0.3) return trickAt(last.to, since, CAMPING, last.to < -far / 2)
  if (pick < (isQuiet ? 0.75 : 0.28)) return napAt(last.to, since, 100 + Math.floor(random() * 100))
  if (!isQuiet && pick < 0.6) return trickAt(last.to, since, Math.floor(random() * CAMPING))

  return walkFrom(last.to, since, far, random)
}

/** How much of a way is done after `at` of its ticks: it starts slowly, and slows down at the end. */
const walked = (at: number, ticks: number) => {
  if (at <= 0) return 0
  if (at >= ticks) return 1
  const ramp = Math.min(RAMP, ticks / 3)
  const speed = 1 / (ticks - ramp)
  if (at < ramp) return (speed * at * at) / (2 * ramp)
  if (at > ticks - ramp) return 1 - (speed * (ticks - at) ** 2) / (2 * ramp)

  return speed * (at - ramp / 2)
}

/** Where it is at that tick: 0 at the bar's right end, negative to the left. */
export const placeAt = ({ since, ticks, from, to }: Plan, tick: number) => from + (to - from) * walked(tick - since, ticks)

/** Soap bubbles rising from its head, each growing and swaying on its way. */
const bubbles = (age: number, isLeft: boolean): Shape[] =>
  [0, 1, 2].flatMap(i => {
    const share = (age - i * 13) / 39
    if (share < 0) return []
    const at = share % 1
    const w = 0.7 + at * 0.9
    const h = w / 2
    const aside = 35.6 + at * 1.4 + Math.sin(at * 9 + i * 2) * 0.5
    // Its dream is on the other side.
    const x = isLeft ? 66 - aside - w : aside
    const y = 5.7 - at * 5

    return [
      rect(x + 0.2, y, w - 0.4, 0.12, BUBBLE),
      rect(x + 0.2, y + h, w - 0.4, 0.12, BUBBLE),
      rect(x, y + 0.1, 0.22, h - 0.08, BUBBLE),
      rect(x + w - 0.22, y + 0.1, 0.22, h - 0.08, BUBBLE),
    ]
  })

export const napping = (age: number, place: number, isLeft = false): View => ({
  ...STILL,
  place,
  eyes: 'closed',
  behind: bubbles(age, isLeft),
  cap: Math.min(1, Math.max(0, age - 2) / 4),
})

export const viewOfPlan = (plan: Plan, tick: number, isLeft = false): View => {
  const age = tick - plan.since
  const place = placeAt(plan, tick)
  if (plan.kind === 'nap') return napping(age, place, isLeft)
  if (plan.kind === 'walk') {
    const isStepping = age > 0 && age < plan.ticks
    const much = Math.min(1, age, plan.ticks - age)
    const turn = Math.cos(Math.PI * age)

    // Its legs take turns, and it bobs with them.
    return {
      ...STILL,
      place,
      dy: isStepping ? 0.09 * (1 - turn) * much : 0,
      kick: isStepping ? -0.8 * turn * much : 0,
      left: isStepping ? 0.12 * (1 + turn) * much : 0,
      right: isStepping ? 0.12 * (1 - turn) * much : 0,
      look: plan.to < plan.from ? -0.7 : 0.7,
    }
  }

  if (plan.kind === 'trick') {
    const at = Math.min(1, Math.max(0, age / plan.ticks))

    const view: View = { ...STILL, place, planted: 1, ...TRICKS[plan.trick ?? 0]?.view(at, age, Math.sin(Math.PI * at)) }

    return plan.trick === CAMPING && plan.isRight !== true ? { ...view, look: -view.look, left: view.right, right: view.left } : view
  }
  // It blinks, at times twice.
  const blink = age % 28

  return { ...STILL, place, look: [0, -0.5, 0, 0.5][Math.floor(age / 14) % 4] ?? 0, eyes: blink === 12 || (blink === 14 && age > 28) ? 'closed' : 'open' }
}
