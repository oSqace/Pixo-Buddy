import { leaving, visiting } from './friends'
import type { Activity } from '../types'
import { dream } from './dreams'
import { alarm, campfire, combo, moon, packing, pizza } from './extra'
import { CAMPING, DANCE, placeAt, SPARKLING } from './idle'
import type { Plan } from './idle'
import { rect } from './pixels'
import type { Shape } from './pixels'
import { chance, dust } from './scene'
import { boom, explosion, flowers, foam, matrix, paper, shootingStar } from './wild'
import { bolts, bulb, faded, fireflies, glitter, hotKeys, rocket, signs, stamp, stars } from './sparkle'

/** Something that happened at a spot of the region, and is seen for a while. Sparks fly away from a `side`. */
export type Effect = {
  kind: 'hit' | 'bolt' | 'spark' | 'heart' | 'confetti' | 'rocket' | 'bulb' | 'boom' | 'flowers' | 'foam' | 'pack' | 'guest' | 'combo' | 'alarm'
  side?: 'left' | 'right' | 'ceiling'
  x: number
  y: number
  power: number
  seed: number
  /** In steps of a flight; below 0 it is still to come. */
  age: number
}

/** For how many steps each is seen. */
const LIFE: Record<Effect['kind'], number> = { hit: 60, bolt: 15, spark: 22, heart: 52, confetti: 110, rocket: 70, bulb: 56, boom: 14, flowers: 170, foam: 110, pack: 34, guest: 60, combo: 40, alarm: 56 }
const BLAZING = 30
const STARRY = 28
const DUSTY = 32
const RINGING = 18

/** One step on: those that are over are gone. */
export const older = (all: readonly Effect[]): Effect[] =>
  all.filter(one => one.age < LIFE[one.kind] - 1).map(one => ({ ...one, age: one.age + 1 }))

/** How far all shakes after a hard hit, aside and up. */
export const quake = (all: readonly Effect[], share: number): { x: number; up: number } => {
  let x = 0
  let up = 0
  for (const { kind, power, age } of all) {
    const left = 1 - (age + share) / 18
    if (kind !== 'hit' || power < 0.95 || left <= 0) continue
    x += Math.sin((age + share) * 2.2) * 0.32 * power * left * left
    up += Math.abs(Math.sin((age + share) * 1.6)) * 0.13 * power * left * left
  }

  return { x, up }
}

/** A flat ring that runs off along the ground: of it one sees the half behind. */
const ring = ({ x, y, power }: Effect, share: number): Shape[] => {
  const wide = 4 + (1 - (1 - share) ** 2) * power * 9
  const high = 0.25 + wide * 0.07
  const color = faded('#ffd79a', 0.95 * (1 - share))

  return Array.from({ length: 25 }, (_, i) => {
    const turn = (Math.PI * i) / 24
    const w = 0.35 + (Math.sin(turn) * wide * Math.PI) / 26

    return { x: x + Math.cos(turn) * wide - w / 2, y: y - 0.16 - Math.sin(turn) * high, w, h: 0.16, color }
  })
}

/** Jagged lines that shoot out along the ground, and close again. */
const cracks = ({ x, y, power, seed }: Effect, age: number): Shape[] => {
  const grown = Math.min(1, age / 5)
  const color = faded('#8a776b', Math.min(1, (LIFE.hit - age) / 25))

  return [-1, 1].flatMap(way =>
    [0, 1].flatMap(branch => {
      const shapes: Shape[] = []
      const pieces = Math.round((branch === 0 ? 7 : 4) * power * grown)
      let at = branch * 1.6
      let high = 0.1
      for (let i = 0; i < pieces; i += 1) {
        const luck = chance(seed + i * 5.3 + branch * 31 + way * 77)
        const w = 0.3 + luck * 1.1
        const next = branch === 0 ? chance(seed + i * 9.1 + way * 13) * 0.42 : 0.2 + i * 0.1 + luck * 0.2
        const left = way > 0 ? x + at : x - at - w
        shapes.push({ x: left, y: y - next - 0.13, w, h: 0.13, color })
        // The step from one piece to the next.
        if (i > 0) shapes.push({ x: way > 0 ? x + at : x - at - 0.2, y: y - Math.max(high, next) - 0.13, w: 0.2, h: Math.abs(next - high) + 0.13, color })
        at += w
        high = next
      }

      return shapes
    }),
  )
}

const SPARKS = ['#ffcc59', '#fff1c2', '#ff9a3d']

/** As sky.ts does it higher up. */
const sparks = ({ side, x, y, power, seed, age }: Effect): Shape[] =>
  Array.from({ length: 10 }, (_, i) => {
    const flown = (0.5 + power * 0.8) * (1.02 - Math.exp(-age * 0.12))
    const out = (2 + 6 * chance(seed + i * 3.7)) * flown
    const along = (i - 4.5) * flown
    const dx = side === 'ceiling' ? along : side === 'right' ? -out : out
    const dy = (side === 'ceiling' ? out : along) * 0.5 + age * age * 0.006

    return { x: x + dx - 0.28, y: y + dy - 0.14, w: 0.56, h: 0.28, color: faded(SPARKS[i % 3]!, 1 - age / LIFE.spark) }
  })

const HEART = ['XX XX', 'XXXXX', 'XXXXX', ' XXX ', '  X  ']

const heart = ({ x, y, seed, age }: Effect): Shape[] => {
  const share = age / LIFE.heart
  const size = 0.38 * Math.min(1, 0.4 + share * 5) * (0.85 + chance(seed) * 0.35)

  return stamp(
    HEART,
    x + (chance(seed + 9) - 0.5) * 6 + Math.sin(share * 7 + seed) * 0.6 - size * 2.5,
    y - 0.9 - share * 3.6,
    size,
    faded(chance(seed + 5) < 0.5 ? '#ef5b7b' : '#f58aa3', 1.7 * (1 - share)),
  )
}

const PAPER = ['#ef5b7b', '#f6c945', '#4aa35a', '#4a86d8', '#a77be0', '#f08a24']

/** It rains down round the figure; `y` is the ground. Each piece turns over as it sinks. */
const confetti = ({ x, y, seed, age }: Effect): Shape[] =>
  Array.from({ length: 44 }, (_, i) => {
    const luck = (n: number) => chance(seed + i * 2.3 + n * 101)
    const at = age - luck(0) * 34
    if (at <= 0) return []
    const top = y - 11 + luck(1) * 3
    const fallen = Math.min(y - 0.15, top + at * (0.13 + luck(2) * 0.08))
    const isDown = fallen >= y - 0.15
    const turn = isDown ? 1 : Math.abs(Math.cos(at * (0.15 + luck(3) * 0.12)))
    const w = 0.25 + 0.5 * turn
    const sway = Math.sin(Math.min(at, 70) * 0.09 + luck(4) * 6) * 0.9

    return [{ x: x + (luck(5) - 0.5) * 34 + sway - w / 2, y: fallen, w, h: isDown ? 0.13 : 0.26, color: faded(PAPER[i % PAPER.length]!, Math.min(at / 5, (LIFE.confetti - age) / 22)) }]
  }).flat()

/** Hardly to be seen any more. */
const isGone = ({ color }: Shape) => color.length === 9 && color.slice(7) < '06'

/** The app refuses a picture of too many parts. So the oldest effects go first where there would be more than `most`. */
export const fitting = (all: readonly Effect[], share: number, most: number): { behind: Shape[]; front: Shape[] } => {
  for (let from = 0; from < all.length; from += 1) {
    const { behind, front } = effectShapes(all.slice(from), share)
    if (behind.length + front.length <= most) return { behind, front }
  }

  return { behind: [], front: [] }
}

/** All of them: those behind the figure, and those before it. `share` is how far the next step has come. */
export const effectShapes = (all: readonly Effect[], share: number): { behind: Shape[]; front: Shape[] } => {
  const behind: Shape[] = []
  const front: Shape[] = []
  for (const effect of all) {
    const one = { ...effect, age: effect.age + share }
    if (one.kind === 'hit') {
      if (one.power > 1.05) behind.push(...cracks(one, one.age))
      if (one.power > 0.85 && one.age < RINGING) behind.push(...ring(one, one.age / RINGING))
      // Only from the sixth level on does it fall so hard.
      if (one.power > 1.35 && one.age < BLAZING) behind.push(...explosion(one.x, one.y, one.seed, one.age / BLAZING))
      if (one.age < DUSTY) behind.push(...dust(one.x, one.y, one.power, one.age / DUSTY, one.seed))
      if (one.power > 0.8 && one.age < STARRY) front.push(...stars(one.x, one.y, one.power, one.seed, one.age / STARRY))
    }
    if (one.kind === 'spark') front.push(...sparks(one))
    if (one.kind === 'heart') front.push(...heart(one))
    if (one.kind === 'confetti') front.push(...confetti(one))
    if (one.kind === 'bolt') front.push(...bolts(one.x, one.y, one.seed, one.age, LIFE.bolt))
    if (one.kind === 'rocket') behind.push(...rocket(one.x, one.y, one.seed, one.age, LIFE.rocket))
    if (one.kind === 'boom') behind.push(...boom(one.x, one.y, one.age, LIFE.boom))
    if (one.kind === 'flowers') behind.push(...flowers(one.x, one.y, one.seed, one.age, LIFE.flowers))
    if (one.kind === 'foam') front.push(...foam(one.x, one.y, one.side === 'right' ? 1 : -1, one.age, LIFE.foam))
    if (one.kind === 'pack') front.push(...packing(one.x, one.y, one.seed, one.side === 'right', one.age / LIFE.pack))
    if (one.kind === 'guest') front.push(...leaving(one.seed, one.x, one.y, one.side === 'right' ? 1 : -1, one.age, LIFE.guest))
    if (one.kind === 'combo') front.push(...combo(one.x, one.y, one.power, one.age, LIFE.combo))
    if (one.kind === 'alarm') front.push(...alarm(one.x, one.y, one.side === 'right' ? 1 : -1, one.age, LIFE.alarm))
    if (one.kind === 'bulb') front.push(...bulb(one.x, one.y, one.age, LIFE.bulb))
  }

  return { behind: behind.filter(one => !isGone(one)), front: front.filter(one => !isGone(one)) }
}

/** Thin lines trailing behind it, by its speed to the right and upwards; x, y is its middle. As sky.ts does it. */
export const wind = (x: number, y: number, speedX: number, speedUp: number, age: number): Shape[] => {
  // A row is twice as high as a column is wide.
  const fast = Math.hypot(speedX, speedUp * 2)
  const force = Math.min(1, (fast - 0.9) / 1.6)
  if (force <= 0) return []
  const toX = speedX / fast
  const toUp = (speedUp * 2) / fast
  const long = 3 + 6 * force
  // The more slanted, the more and the smaller the pieces of a line.
  const pieces = Math.min(8, Math.max(4, Math.ceil((long * Math.min(Math.abs(toX), Math.abs(toUp))) / 0.45)))
  const piece = long / pieces

  return [0, 1, 2, 3, 4].flatMap(lane => {
    const aside = (lane - 2) * 1.75
    const start = 3 + ((age * 0.7 + lane * 1.7) % 2.5)

    return Array.from({ length: pieces }, (_, i) => {
      const back = start + (i + 0.5) * piece
      const w = Math.max(0.2, Math.abs(toX) * piece)
      const h = Math.max(0.1, (Math.abs(toUp) * piece) / 2)

      return {
        x: x - toX * back - toUp * aside - w / 2,
        y: y - (-toUp * back + toX * aside) / 2 - h / 2,
        w,
        h,
        color: faded('#b9cad6', 0.85 * force * (1 - (i + 0.5) / pieces)),
      }
    })
  })
}

/** Little clouds where its feet have just been, `x` its middle at place 0 and `y` the ground. */
const footDust = (plan: Plan, tick: number, x: number, y: number): Shape[] => {
  const way = plan.to < plan.from ? 1 : -1

  return [0, 1, 2, 3, 4, 5].flatMap(i => {
    const born = Math.floor(tick) - i
    const age = born - plan.since
    // None as it sets off, and the last are gone when it stands.
    if (age < 2 || age > plan.ticks - 7) return []
    const share = (tick - born) / 6
    const luck = chance(born)
    const w = (0.6 + luck * 0.5) * (0.6 + share)
    const left = x + placeAt(plan, born) + way * (2 + (born % 2) * 1.6 + share * 1.3) - w / 2
    const top = y - w / 2 - share * (0.25 + luck * 0.4)
    const color = faded(born % 2 === 0 ? '#b3a79f' : '#cfc4bb', 0.85 * (1 - share))

    return [
      { x: left + w * 0.2, y: top, w: w * 0.6, h: w / 8, color },
      { x: left, y: top + w / 8, w, h: (w * 3) / 8, color },
    ]
  })
}

const NOTES = [
  ['  XX', '  X ', '  X ', 'XXX ', 'XX  '],
  [' XXXXX', ' X   X', ' X   X', 'XX  XX', 'XX  XX'],
]

const notes = (plan: Plan, tick: number, x: number, y: number): Shape[] =>
  [0, 1, 2, 3, 4, 5].flatMap(i => {
    const share = (tick - plan.since - 1 - i * 3) / 11
    if (share <= 0 || share >= 1) return []
    const way = i % 2 === 0 ? 1 : -1

    return stamp(
      NOTES[i % 2]!,
      x + placeAt(plan, tick) + way * (4.5 + share * 2.5) + Math.sin(share * 9 + i) * 0.5 - 0.9,
      y - 2.6 - share * 3.4,
      0.36,
      faded(PAPER[(i * 5 + 3) % PAPER.length]!, Math.min(share * 6, 2 * (1 - share))),
    )
  })

/** What goes with what it does by itself. */
export const idleShapes = (plan: Plan, tick: number, x: number, y: number, isLeft = false): Shape[] => {
  if (plan.kind === 'walk') return footDust(plan, tick, x, y)
  const at = (tick - plan.since) / plan.ticks
  const middle = x + placeAt(plan, tick)
  const age = tick - plan.since
  const left = plan.ticks - age
  // On the bar's left half there is more room to its right.
  const way = isLeft ? 1 : -1
  if (plan.kind === 'nap') return [...moon(middle, y, -way, age, left), ...dream(middle, y, way, age, left, plan.since), ...shootingStar(middle, y, tick - plan.since), ...fireflies(middle, y, tick - plan.since, plan.since + plan.ticks - tick)]
  if (plan.kind !== 'trick' || at <= 0 || at >= 1) return []
  if (plan.trick === CAMPING) return campfire(middle, y, plan.isRight === true ? 1 : -1, age, Math.min(1, age / 8, left / 8))
  if (plan.trick === DANCE) return notes(plan, tick, x, y)

  return SPARKLING.includes(plan.trick ?? -1) ? glitter(middle, y, tick, Math.sin(Math.PI * at)) : []
}

/** The light of each screen. */
const LIGHT: Record<Activity, string> = {
  think: '#a58cf0',
  code: '#7fb2ff',
  read: '#ffe9bd',
  search: '#ffe9bd',
  run: '#6fdc8c',
  test: '#6fdc8c',
  git: '#8fa8ff',
  web: '#d5ecff',
  agent: '#8cc4f0',
  plan: '#ffe9bd',
  chat: '#8fd0e8',
  image: '#ffd0a0',
}

/** The light round the screen, and on the figure's side towards it. */
const light = (activity: Activity, tick: number): { behind: Shape[]; front: Shape[] } => {
  const color = LIGHT[activity]
  const power = 0.85 + Math.sin(tick * 0.55) * 0.1 + Math.sin(tick * 1.7) * 0.05

  return {
    behind: [
      ...[0, 1, 2].map(i => rect(14.4 - i * 0.95, 4.1 - i * 0.47, 11.2 + i * 1.9, 3.3 + i * 0.8, faded(color, 0.13 * power))),
      // It widens on its way to the figure, and gets weaker.
      ...Array.from({ length: 4 }, (_, i) => rect(25 + i * 1.2, 5 - i * 0.14, 1.2, 2 + i * 0.2, faded(color, 0.31 * power * (1 - i / 4.6)))),
    ],
    front: [
      rect(28, 7.2, 1, 0.5, faded(color, 0.45 * power)),
      ...Array.from({ length: 4 }, (_, i) => rect(29 + i * 1.2, 6, 1.2, 1.72, faded(color, 0.41 * power * (1 - i / 4) ** 1.4))),
    ],
  }
}

/** Steam curling up from the mug. */
const steam = (tick: number): Shape[] =>
  Array.from({ length: 6 }, (_, i) => {
    const share = (tick / 16 + i / 6) % 1
    const w = 0.3 + share * 0.6

    return rect(26.75 + (i % 3) * 0.35 + Math.sin(share * 6 + i * 2.1) * 0.45 * (0.3 + share) - w / 2, 6.55 - share * 2.7, w, w / 2, faded('#c3d0d9', 0.75 * Math.min(1, share * 6) * (1 - share)))
  })

/** Specks of light that jump off each key it hits. */
const keySparks = (tick: number): Shape[] =>
  [0, 1, 2, 3].flatMap(i => {
    const born = Math.floor(tick) - i
    // As in work.ts: when it types, and which key.
    if (born < 1 || born % 26 >= 21) return []
    const at = (tick - born) / 4

    return [0, 1].map(n => {
      const luck = chance(born * 3 + n * 17)
      const w = 0.44 * (1 - at * 0.5)

      return rect(
        29.4 + ((born * 5) % 7) * 1.18 + (luck - 0.5) * 4 * at - w / 2,
        7.4 - (1.5 + luck * 2) * at * (1.7 - at),
        w,
        w / 2,
        faded(['#ffd84d', '#fff3c4', '#7fe0ff'][n]!, 1.5 * (1 - at)),
      )
    })
  })

/** What goes with its desk, in the figure's own cells, `tick` ticks into the work. The screen is to its left, or right. */
export const deskShapes = (tick: number, activity: Activity, isRight: boolean, isFirm: boolean, guest = 0): { behind: Shape[]; front: Shape[] } => {
  const { behind, front } = light(activity, tick)
  const turned = (all: Shape[]) => (isRight ? all.map(one => ({ ...one, x: 66 - one.x - one.w })) : all)

  // While its body jiggles the light on it would hang in the air.
  return { behind: turned([...behind, ...(activity === 'run' ? matrix(tick) : [])]), front: turned([...pizza(tick), ...(isFirm ? front : []), ...steam(tick), ...keySparks(tick), ...(activity === 'code' ? signs(tick) : []), ...visiting(tick, guest), ...(activity === 'read' || activity === 'plan' ? paper(tick) : []), ...hotKeys(tick)]) }
}
