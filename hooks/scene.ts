import { DARK, HEIGHT, FUR, rect, WIDTH } from './pixels'
import type { Shape } from './pixels'

/** What it is pressed against. */
export type Side = 'floor' | 'ceiling' | 'right' | 'left'

/** How the figure stands. Arms are 0 (down) to 1 (up); dy is cells upwards. */
export type View = {
  eyes: 'open' | 'closed' | 'wide'
  look: number
  /** Where on the bar all of it is: 0 at the right end, negative to the left. */
  place: number
  dy: number
  /** How high all of it is off the bar, in cells. */
  up: number
  /** How far its feet swing aside from its head, in cells. */
  sway: number
  /** How far its belly bulges aside, and how much longer than usual it is pulled: jelly. */
  belly: number
  stretch: number
  /** A wave through its body, how far its eyes bob up, and how firmly its feet are on the ground, 0 to 1. */
  ripple: number
  bob: number
  planted: number
  /** How far it is from the pane's edges: its jelly does not swing through them. */
  freeLeft: number
  freeRight: number
  /** Its legs kicking, -1 to 1. */
  kick: number
  /** How flat it is pressed, 0 to 1, and against what. */
  flat: number
  side: Side
  left: number
  right: number
  behind: Shape[]
  front: Shape[]
  /** The hand on a key while it types. */
  hand?: 'left' | 'right' | 'none'
  /** Its hat for December, and how far its nightcap is on, 0 to 1. */
  isWinter?: boolean
  cap?: number
  /** Where the tip of its tail is, -1 to 1; swinging it trails behind by itself. */
  tail?: number
}

export const STILL: View = { eyes: 'open', look: 0, place: 0, dy: 0, up: 0, sway: 0, belly: 0, stretch: 0, ripple: 0, bob: 0, planted: 0, freeLeft: 99, freeRight: 99, kick: 0, flat: 0, side: 'floor', left: 0, right: 0, behind: [], front: [] }

const SHADE = '#6b5cb8'

// Always three shapes to an eye, so that one picture can glide into the next.
const eye = (x: number, eyes: View['eyes']): Shape[] => {
  const tall = { open: 0.6, closed: 0.15, wide: 0.9 }[eyes]
  const top = 6.75 - tall / 2

  return [
    rect(x, top, 0.9, tall, DARK),
    rect(x, top, 0.9, tall / 2, DARK),
    rect(x + 0.45, top, 0.45, Math.min(tall, 0.25), eyes === 'closed' ? DARK : '#ffffff'),
  ]
}

/** How far aside a part at height `y` is. In the air its head stays where it is, on the ground its feet do. */
const lean = ({ sway, belly, ripple, planted, freeLeft, freeRight }: View, y: number) => {
  const low = Math.max(0, y - 6) / 2.9
  const part = Math.PI * Math.min(1, low)

  const aside = sway * (low ** 1.4 - planted) + belly * 0.8 * Math.sin(part) + ripple * 0.6 * Math.sin(2 * part)

  return Math.min(Math.max(0, freeRight), Math.max(-Math.max(0, freeLeft), aside))
}

/** How much wider its middle is: pushed short its belly swells, pulled long it has a waist. */
const swell = (stretch: number, y: number) =>
  1 - 0.45 * stretch * Math.sin(Math.PI * Math.min(1, Math.max(0, y - 6) / 2.1))

/** A part of the jelly; its tail moves as the place `at` where it grows from does, so that it never comes off. */
const soften = (one: Shape, view: View, at = one.y): Shape => {
  const { stretch, planted } = view
  const swollen = swell(stretch, at)
  const aside = lean(view, at)
  // Where a part of a leg would lose the one below it, as that is so far aside, it reaches over to it.
  const next = lean(view, one.y + one.h) - aside
  const reach = one.y < 8 ? 0 : Math.max(0, Math.abs(next) - one.w * 0.7)
  const x = 33 + (one.x - 33) * swollen + aside - (next < 0 ? reach : 0)
  // Pulled longer it gets thinner, pushed shorter it gets wider.
  const wide = 1 - 0.45 * stretch
  const tall = 1 + stretch

  return { ...one, x: 33 + (x - 33) * wide, y: 6 + (one.y - 6) * tall - 2.9 * stretch * planted, w: (one.w * swollen + reach) * wide, h: one.h * tall }
}

/** A leg: one block, or four that bend while it sways. */
const leg = (x: number, tall: number, isSoft: boolean): Shape[] =>
  isSoft
    ? [0, 1, 2, 3].map(i => rect(x, 8 + (tall / 4) * i, 0.9, tall / 4 + 0.02, SHADE))
    : [rect(x, 8, 0.9, tall, SHADE)]

/** Its body: one block, or slices that shift against each other while it sways. */
const body = (isSoft: boolean): Shape[] =>
  !isSoft
    ? [rect(29.5, 6, 7, 2.1, FUR)]
    : Array.from({ length: 10 }, (_, i) => rect(29.5, 6 + i * 0.21, 7, 0.23, FUR))

/** Pressed flat against a side: thinner towards it, and wider along it. */
const press = (one: Shape, flat: number, side: Side): Shape => {
  if (flat < 0.01) return one
  const isUpright = side === 'floor' || side === 'ceiling'
  const wide = isUpright ? 1 + 0.45 * flat : 1 - 0.5 * flat
  const tall = isUpright ? 1 - 0.5 * flat : 1 + 0.3 * flat
  const x = { floor: 33, ceiling: 33, right: 38, left: 28 }[side]
  const y = { floor: 8.9, ceiling: 6, right: 7.45, left: 7.45 }[side]

  return { ...one, x: x + (one.x - x) * wide, y: y + (one.y - y) * tall, w: one.w * wide, h: one.h * tall }
}

/** How far it gives way to an edge that it is too wide for; pulled thin against one, it stays right at it. */
const giveWay = ({ stretch, flat, side, freeLeft, freeRight }: View) => {
  const wide = (1 - 0.45 * stretch) ** 2
  const isUpright = side === 'floor' || side === 'ceiling'
  const more = isUpright ? 5 * wide * (1 + 0.45 * flat) - 5 : 5 * (wide - 1) * (1 - 0.5 * flat)

  const thin = isUpright ? 0 : Math.max(0, -more) * Math.min(1, flat * 4)

  return Math.max(0, more - Math.max(0, freeLeft)) - Math.max(0, more - Math.max(0, freeRight)) + (side === 'right' ? thin : -thin)
}

const PINK = '#f2a0b5'

/** Its ears, in three steps, pink inside, and its nose. */
const EARS: Shape[] =
  [[5.25, 1], [5.5, 1.5], [5.75, 2]].flatMap(([y, w]) => [rect(29.5, y!, w!, 0.27, FUR), rect(36.5 - w!, y!, w!, 0.27, FUR)])
const FACE = [rect(30, 5.75, 0.5, 0.25, PINK), rect(35.5, 5.75, 0.5, 0.25, PINK), rect(32.5, 7, 1, 0.25, PINK)]

/** Its tail, in three steps: the higher, the further it swings. */
const tailOf = ({ tail = 0, sway, freeRight }: View): Shape[] => {
  // At the pane's edge it folds in.
  const aside = Math.min(Math.max(0, freeRight) - 0.55, Math.min(1, Math.max(-1, tail - sway * 0.3)) * 0.5)

  return [rect(36, 7.35, 1.35, 0.3, FUR), rect(37.1 + aside / 2, 7.05, 0.95, 0.32, FUR), rect(37.6 + aside, 6, 0.95, 1.07, FUR)]
}

/** A front paw: it shows as soon as it is moved, 0 to 1 up. */
const paw = (up: number, isLeft: boolean): Shape => {
  const out = Math.max(0.02, 1.6 * Math.min(1, Math.abs(up)))

  return rect(isLeft ? 29.6 - out : 36.4, 6.9 - up * 0.9, out, 0.55, FUR)
}

/** The figure, lifted by `dy`. */
const figure = (view: View): Shape[] => {
  const isSoft = view.sway !== 0 || view.belly !== 0 || view.stretch !== 0 || view.ripple !== 0

  return [
    ...[30, 31.5, 33.6, 35.1].flatMap((x, i) => leg(x, 0.9 + (i % 3 === 0 ? 1 : -1) * view.kick * 0.4, isSoft)),
    ...body(isSoft),
    ...EARS,
    paw(view.left, true),
    paw(view.right, false),
    rect(29.5, 7.85, 7, 0.25, SHADE),
    ...FACE,
    ...hat(view),
    ...[...eye(31 + view.look, view.eyes), ...eye(34.1 + view.look, view.eyes)].map(one => ({ ...one, y: one.y - view.bob })),
  ]
    .map(shape => soften(shape, view))
    .concat(tailOf(view).map(shape => soften(shape, view, 7.35)))
    .map(shape => press(shape, view.flat, view.side))
    .map(shape => ({ ...shape, x: shape.x + giveWay(view), y: shape.y - view.dy }))
}

/** What it has on its head, between its ears. The backdrop knows the red one too. */
const hat = ({ isWinter, cap = 0 }: View): Shape[] =>
  cap > 0
    ? [
        rect(31.5, 5.3, 3, 0.45, 'B'),
        rect(32, 4.95, 2.9, 0.4, 'B'),
        rect(33, 4.55, 2.4, 0.45, 'B'),
        rect(34.9, 4.75, 0.8, 0.55, 'B'),
        rect(34.9, 5.25, 0.8, 0.4, 'Y'),
        rect(31.2, 5.7, 3.6, 0.4, 'b'),
      ].map(one => ({ ...one, y: 6.05 - (6.05 - one.y) * cap, h: one.h * cap }))
    : isWinter === true
      ? [
          rect(31.5, 5.3, 3, 0.45, 'R'),
          rect(32, 4.95, 2.7, 0.4, 'R'),
          rect(33, 4.55, 2.2, 0.45, 'R'),
          rect(34.9, 4.75, 0.7, 0.5, '#f4f4f4'),
          rect(31.2, 5.7, 3.6, 0.4, '#f4f4f4'),
        ]
      : []

const mix = (from: number, to: number, share: number) => from + (to - from) * share

/** Shapes on their way to the next picture; one that jumps or changes color waits for it. */
const glide = (from: readonly Shape[], to: readonly Shape[], share: number): Shape[] =>
  from.map((one, i) => {
    const next = to[i]
    if (from.length !== to.length || next === undefined || next.color !== one.color) return one
    if (Math.abs(next.x - one.x) > 2.6 || Math.abs(next.y - one.y) > 1.6) return one

    return {
      x: mix(one.x, next.x, share),
      y: mix(one.y, next.y, share),
      w: mix(one.w, next.w, share),
      h: mix(one.h, next.h, share),
      color: one.color,
    }
  })

/** The picture between two ticks: `share` 0 is the first, 1 the second. */
export const tween = (from: View, to: View, share: number): View => ({
  ...from,
  look: mix(from.look, to.look, share),
  place: mix(from.place, to.place, share),
  dy: mix(from.dy, to.dy, share),
  kick: mix(from.kick, to.kick, share),
  left: mix(from.left, to.left, share),
  right: mix(from.right, to.right, share),
  behind: glide(from.behind, to.behind, share),
  front: glide(from.front, to.front, share),
})

const MOVING = ['look', 'place', 'up', 'sway', 'belly', 'stretch', 'ripple', 'bob', 'planted', 'kick', 'left', 'right'] as const

/** The picture between two steps of a flight: `share` 0 is the first, 1 the second. */
export const between = (from: View, to: View, share: number): View => {
  const view = { ...to }
  for (const key of MOVING) view[key] = mix(from[key], to[key], share)
  if (from.side === to.side) view.flat = mix(from.flat, to.flat, share)

  return view
}

/** Cuts a shape at the region's edges. */
export const cut = ({ x, y, w, h: tall, color }: Shape, columns: number, rows: number): Shape[] => {
  const left = Math.max(0, x)
  const top = Math.max(0, y)
  const width = Math.min(columns, x + w) - left
  const height = Math.min(rows, y + tall) - top

  return width > 0.01 && height > 0.01 ? [{ x: left, y: top, w: width, h: height, color }] : []
}

/** A number from 0 to 1 that looks random and is the same for the same `n`. */
export const chance = (n: number) => {
  const wild = Math.sin(n * 127.1 + 11.7) * 43758.5453

  return wild - Math.floor(wild)
}
export const clear = (share: number) => Math.round(255 * Math.min(1, Math.max(0, share))).toString(16).padStart(2, '0')

/**
 * What it raises where it hits the ground: clouds that roll off to both sides, grow and thin out, and crumbs that
 * are flung up and fall back. `share` 0 is the hit, 1 when all is gone; the harder the hit, the more there is.
 */
export const dust = (middle: number, ground: number, power: number, share: number, seed = 0): Shape[] =>
  [-1, 1].flatMap(way => {
    const luck = (n: number) => chance(seed + n * 3.7 + way * 57)
    const out = 1 - (1 - share) ** 3
    const clouds = Array.from({ length: Math.round(2 + 2.5 * power) }, (_, i): Shape[] => {
      const wide = (1.1 + luck(i) * 0.9) * (0.55 + 0.45 * power) * (0.45 + 0.9 * out) * (1 - 0.35 * share)
      const tall = wide / 2
      const x = middle + way * (3.2 + out * power * (0.8 + i * 1.25 + luck(i + 20) * 0.8)) - wide / 2
      const y = ground - tall - out * power * luck(i + 40) * (1.1 - i * 0.12)
      const color = `${i % 2 === 0 ? '#b3a79f' : '#cfc4bb'}${clear(0.8 * (1 - share) ** 1.3)}`

      // Round, in three layers that do not overlap.
      return [
        { x: x + wide * 0.2, y, w: wide * 0.6, h: tall * 0.25, color },
        { x, y: y + tall * 0.25, w: wide, h: tall * 0.5, color },
        { x: x + wide * 0.2, y: y + tall * 0.75, w: wide * 0.6, h: tall * 0.25, color },
      ]
    }).flat()
    const crumbs = Array.from({ length: Math.round(1 + 3 * power) }, (_, i): Shape => {
      const at = Math.min(1, share * (1.1 + luck(i + 60) * 0.5))
      const wide = 0.28 + luck(i + 80) * 0.24
      const high = power * (0.7 + luck(i + 100) * 1.3) * 4 * at * (1 - at)

      return {
        x: middle + way * (3.8 + at * power * (1.5 + luck(i + 120) * 5)) - wide / 2,
        y: ground - wide / 2 - high,
        w: wide,
        h: wide / 2,
        color: `#e3d8ce${clear(1.6 * (1 - share))}`,
      }
    })

    return [...clouds, ...crumbs]
  })
/** All of a picture, back to front, in a region `columns` wide and `rows` high. */
export const shapesOf = (view: View, columns: number, rows = HEIGHT): Shape[] =>
  [...view.behind, ...figure(view), ...view.front].flatMap(one =>
    cut({ ...one, x: one.x + columns - WIDTH + view.place, y: one.y + rows - HEIGHT - view.up }, columns, rows),
  )
