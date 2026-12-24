import type { Shape } from './pixels'
import { chance, clear } from './scene'

export const faded = (color: string, share: number) => `${color}${clear(share)}`

export const block = (x: number, y: number, w: number, h: number, color: string): Shape => ({ x: x - w / 2, y: y - h / 2, w, h, color })

/** Pixel art in one color, its top left at x, y; an X is a pixel. */
export const stamp = (rows: readonly string[], x: number, y: number, size: number, color: string): Shape[] =>
  rows.flatMap((row, r) =>
    [...row.matchAll(/X+/g)].map(run => ({ x: x + run.index * size, y: y + (r * size) / 2, w: run[0].length * size, h: size / 2, color })),
  )

/** A round glow, `w` columns wide, in layers that do not overlap. */
export const glow = (x: number, y: number, w: number, color: string): Shape[] =>
  [-2, -1, 0, 1, 2].map(i => block(x, y + (i * w) / 10, w * [1, 0.86, 0.5][Math.abs(i)]!, w / 10, color))

/** The same for something small, in three pieces. */
const gleam = (x: number, y: number, w: number, color: string): Shape[] =>
  [-1, 0, 1].map(i => block(x, y + i * w * 0.2, w * (i === 0 ? 1 : 0.6), w * (i === 0 ? 0.3 : 0.1), color))

/** A twinkle with four points, `size` columns wide. */
export const twinkle = (x: number, y: number, size: number, color: string): Shape[] => [
  block(x, y, size, size * 0.12, color),
  block(x, y, size * 0.24, size * 0.5, color),
]

/** A line in small steps, from one point to another. */
const line = (x0: number, y0: number, x1: number, y1: number, thick: number, color: string): Shape[] => {
  const pieces = Math.max(1, Math.min(8, Math.ceil(Math.min(Math.abs(x1 - x0), Math.abs(y1 - y0) * 2) / 0.3)))
  const w = Math.max(thick, Math.abs(x1 - x0) / pieces)
  const h = Math.max(thick / 2, Math.abs(y1 - y0) / pieces)

  return Array.from({ length: pieces }, (_, i) => {
    const at = (i + 0.5) / pieces

    return block(x0 + (x1 - x0) * at, y0 + (y1 - y0) * at, w, h, color)
  })
}

const STAR = ['   X   ', '  XXX  ', 'XXXXXXX', ' XXXXX ', ' XX XX ', ' X   X ']

/** Yellow stars bursting out of a hit, `share` 0 to 1. */
export const stars = (x: number, y: number, power: number, seed: number, share: number): Shape[] => {
  const out = 1 - (1 - share) ** 3

  return Array.from({ length: Math.round(1 + 3 * power) }, (_, i, all = Math.round(1 + 3 * power)) => {
    // Fanned out over the ground.
    const turn = Math.PI * (0.1 + (0.8 * (i + 0.5)) / all)
    const far = (6 + chance(seed + i * 4.1) * 4) * (0.4 + 0.6 * out) * (0.6 + 0.3 * power)
    const size = (0.26 + chance(seed + i * 6.7) * 0.1) * Math.min(1, share * 6) * (1 - 0.4 * share)
    if (size <= 0.01) return []

    return stamp(STAR, x + Math.cos(turn) * far - size * 3.5, y - 1 - (Math.sin(turn) * far) / 2 - size * 1.5, size, faded(i % 2 === 0 ? '#ffd45e' : '#ffb93d', 1.8 * (1 - share)))
  }).flat()
}

/** Jagged lightning round a hit; it jumps to another shape every few steps. */
export const bolts = (x: number, y: number, seed: number, age: number, life: number): Shape[] => {
  const now = Math.floor(age / 3)
  const light = 1 - age / life

  return [0, 1, 2, 3, 4].flatMap(i => {
    const luck = (n: number) => chance(seed + now * 13.7 + i * 5.3 + n * 2.9)
    if (luck(0) < 0.2) return []
    const turn = Math.PI * (0.08 + 0.21 * i)
    const shapes: Shape[] = []
    let fromX = x + Math.cos(turn) * 4.5
    let fromY = y - 1 - Math.sin(turn) * 1.6
    for (let n = 1; n <= 4; n += 1) {
      const toX = fromX + Math.cos(turn) * 1.5 + (luck(n) - 0.5) * 2.2
      const toY = Math.min(y - 0.1, fromY - Math.sin(turn) * 0.75 + (luck(n + 9) - 0.5) * 0.8)
      shapes.push(...line(fromX, fromY, toX, toY, 0.42 - n * 0.06, faded(n < 3 ? '#e4f5ff' : '#8fd0ff', light)))
      fromX = toX
      fromY = toY
    }

    return shapes
  })
}

const FIRE = ['#ff6b81', '#ffd45e', '#6fd3ff', '#8be08f', '#c79bff']

/** A little rocket: it rises for the first part of its life, then bursts. */
export const rocket = (x: number, y: number, seed: number, age: number, life: number): Shape[] => {
  if (age < 0) return []
  const rise = 20
  const top = y - 8.2 - chance(seed + 3) * 2.2
  const color = FIRE[Math.floor(chance(seed + 7) * FIRE.length)] ?? '#ffd45e'
  if (age < rise) {
    const at = 1 - (1 - age / rise) ** 2
    const high = y - 3 + (top - y + 3) * at

    return [0, 1, 2, 3].map(i => block(x + Math.sin(i * 2 + age) * 0.08 * i, high + i * 0.24, 0.3 - i * 0.04, 0.22, faded(i === 0 ? '#fff3c4' : '#ffb93d', 1 - i * 0.24)))
  }
  const share = (age - rise) / (life - rise)
  const out = 1 - (1 - share) ** 3

  return [
    ...(share < 0.12 ? glow(x, top, 2.6, faded('#fff8e0', 0.8 - share * 6)) : []),
    ...Array.from({ length: 26 }, (_, i) => {
      const isInner = i >= 16
      const turn = (2 * Math.PI * i) / (isInner ? 10 : 16) + seed
      const far = (isInner ? 3 : 5.8) * out * (0.9 + chance(seed + i) * 0.2)
      const size = 0.42 * (1 - share * 0.5)

      return block(x + Math.cos(turn) * far, top + (Math.sin(turn) * far) / 2 + share * share * 1.3, size, size / 2, faded(isInner ? '#fff3c4' : color, 1.7 * (1 - share) * (share > 0.5 && (i + Math.floor(age / 2)) % 3 === 0 ? 0.3 : 1)))
    }),
  ]
}

const BULB = [' XXX ', 'XXXXX', 'XXXXX', 'XXXXX', ' XXX ']

/** An idea: a light bulb that pops up over its head and shines. */
export const bulb = (x: number, y: number, age: number, life: number): Shape[] => {
  const share = age / life
  const light = Math.min(1, age / 4, (1 - share) * 4)
  const size = 0.4 * Math.min(1, 0.3 + age / 6)
  const top = y - 2.5 - Math.min(1, age / 8) * 0.4
  // It flickers on.
  const isOn = age > 10 || Math.floor(age / 2) % 2 === 1
  const shine = 1.5 + Math.sin(age * 0.35) * 0.12

  return [
    ...(isOn ? [...glow(x, top + 0.55, 4.4 * shine, faded('#ffe27a', 0.1 * light)), ...glow(x, top + 0.55, 3 * shine, faded('#ffe27a', 0.16 * light))] : []),
    ...stamp(BULB, x - size * 2.5, top, size, faded(isOn ? '#ffe27a' : '#b8b2a4', light)),
    ...(isOn ? [block(x - size * 0.8, top + size * 0.9, size, size * 0.6, faded('#fffbe6', light))] : []),
    block(x, top + size * 2.75, size * 3, size * 0.45, faded('#9a9a9a', light)),
    block(x, top + size * 3.25, size * 1.8, size * 0.4, faded('#77777a', light)),
    ...(isOn
      ? [-2, -1, 0, 1, 2].map(i => {
          const turn = (i * Math.PI) / 5

          return block(x + Math.sin(turn) * 2 * shine, top + 0.5 - Math.cos(turn) * shine, 0.42, 0.21, faded('#ffd45e', light))
        })
      : []),
  ]
}

/** How wildly it is shaken, 0 to 1: the energy of its swing. */
export const sweatOf = (swing: number, swingSpeed: number) => Math.min(1, Math.max(0, (Math.hypot(swing, swingSpeed * 4.5) - 1.8) / 1.2))

/** Drops flying off it to both sides; x, y is its middle. As sky.ts does it higher up. */
export const sweat = (x: number, y: number, much: number, age: number): Shape[] =>
  much <= 0
    ? []
    : [-1, 1].flatMap(way =>
        [-4, -3, -2, -1, 0, 1].map(lane => {
          const at = (((age * 0.045 + chance(lane * 3.1 + way * 7)) % 1) + 1) % 1
          const out = 4.5 + at * 5

          return block(x + way * out, y + ((lane + 0.5) * 1.2 + (out - 4) ** 2 * 0.06) / 2, 0.36, 0.24, faded('#8fd3ff', much * Math.min(1, at * 8) * (1 - at) * 1.4))
        }),
      )

/** Sparkles that come and go round it, `much` 0 to 1. */
export const glitter = (x: number, y: number, tick: number, much: number): Shape[] =>
  Array.from({ length: 9 }, (_, i) => {
    const turn = tick / 5 + chance(i * 3.3)
    const at = turn - Math.floor(turn)
    const luck = (n: number) => chance(i * 7.1 + Math.floor(turn) * 3.7 + n * 19)
    const size = Math.sin(Math.PI * at) * (0.8 + luck(0) * 0.9) * much

    return size < 0.1 ? [] : twinkle(x + ((((i * 4) % 9) + luck(1)) / 9 - 0.5) * 15, y - 0.4 - luck(2) * 4, size, faded(i % 3 === 0 ? '#ffffff' : i % 3 === 1 ? '#ffe680' : '#ffc46b', 0.95))
  }).flat()

/** Fireflies drifting round it as it sleeps, `left` ticks before that ends: they come and go softly, and leave its face free. */
export const fireflies = (x: number, y: number, age: number, left: number): Shape[] => {
  const here = Math.max(0, Math.min(1, age / 14, left / 10))

  return [0, 1, 2, 3, 4, 5].flatMap(i => {
    const luck = (n: number) => chance(i * 5.7 + n * 23)
    const pulse = 0.5 + 0.5 * Math.sin(age * (0.16 + luck(0) * 0.07) + i * 2.4)
    const light = here * pulse * Math.sqrt(pulse)
    if (light < 0.02) return []
    const home = -9.5 + i * 3.8
    const atX = x + home + Math.sin(age * 0.05 + i * 1.9) * 1.7 + Math.sin(age * 0.023 + i) * 1.1
    const atY = y - (Math.abs(home) < 6 ? 4 : 1.4 + luck(1) * 2.4) + Math.sin(age * 0.061 + i * 2.7) * 0.45

    return [
      block(atX, atY, 1.8, 0.9, faded('#d8f36a', 0.1 * light)),
      ...gleam(atX, atY, 1.15, faded('#d8f36a', 0.28 * light)),
      block(atX, atY, 0.44, 0.22, faded('#f6ffc2', light)),
    ]
  })
}
/** A butterfly on its way over the bar: from where, to the right (1) or left (-1), and for how many steps so far. */
export type Butterfly = { from: number; way: 1 | -1; age: number }
/** Its way takes nine seconds. */
export const FLUTTER = 360

/** Where it is `age` steps on its way: a calm arc, always onwards. `up` is over the figure's head. */
export const flutter = ({ from, way }: Butterfly, age: number) => {
  const at = age / FLUTTER

  return {
    x: from + way * (-17 + 34 * at + Math.sin(at * 4 * Math.PI) * 1.2),
    up: 2.3 + Math.sin(at * 3 * Math.PI) * 0.9,
    light: Math.max(0, Math.min(1, age / 24, (FLUTTER - age) / 24)),
  }
}

/** One wing in rows, top to bottom: how far from the body it begins, and how wide it is. */
const WING = [[0.55, 0.85], [0.3, 1.35], [0.11, 1.6], [0.11, 1.35], [0.11, 0.85], [0.15, 0.95], [0.3, 0.6]] as const
const FEATHER = 0.16

/** The butterfly, `y` the top of the figure's head. */
export const butterfly = (one: Butterfly, age: number, y: number): Shape[] => {
  const { x, up, light } = flutter(one, age)
  if (light <= 0) return []
  // Some three beats a second, and it bobs with them.
  const beat = Math.cos(age * 0.42)
  const open = 0.62 + 0.38 * beat
  const middle = y - up + beat * 0.07
  const top = middle - (WING.length * FEATHER) / 2

  return [
    ...[-1, 1].flatMap(side => {
      const part = (near: number, wide: number, row: number, tall: number, color: string): Shape => {
        const w = wide * open

        return { x: side > 0 ? x + near * open : x - near * open - w, y: top + row * FEATHER, w, h: tall * FEATHER, color: faded(color, light) }
      }

      return [
        ...WING.flatMap(([near, wide], row) => [
          part(near, wide - 0.28, row, 1, row < 4 ? '#5fa8ea' : '#9ccbf5'),
          // A darker rim.
          part(near + wide - 0.28, 0.28, row, 1, '#3a76b8'),
        ]),
        part(0.75, 0.42, 1.5, 1.4, '#ffd45e'),
      ]
    }),
    block(x, middle, 0.24, 1.05, faded('#8a6f63', light)),
    block(x - 0.2, middle - 0.62, 0.12, 0.22, faded('#8a6f63', light)),
    block(x + 0.2, middle - 0.62, 0.12, 0.22, faded('#8a6f63', light)),
  ]
}
const SIGNS = [
  ['  XX', ' X  ', 'X   ', ' X  ', '  XX'],
  ['XX  ', '  X ', '   X', '  X ', 'XX  '],
  ['  X', ' X ', 'X  ', ' X ', '  X'],
  [' X X ', 'XXXXX', ' X X ', 'XXXXX', ' X X '],
  ['X  ', ' X ', '  X', ' X ', 'X  '],
  ['   ', 'XXX', '   ', 'XXX', '   '],
]

/** Brackets and signs floating up out of the screen while it writes code. In the desk's own cells. */
export const signs = (tick: number): Shape[] =>
  [0, 1, 2].flatMap(i => {
    const turn = tick / 30 + i / 3
    const at = turn - Math.floor(turn)
    const n = Math.floor(turn) * 3 + i
    const color = ['#7fb2ff', '#f2a0b5', '#f6c945', '#8be08f'][n % 4]!

    return stamp(SIGNS[Math.floor(chance(n * 1.9) * SIGNS.length)]!, 16 + chance(n * 2.7) * 6.5 + Math.sin(at * 6 + i) * 0.5, 4.3 - at * 3.6, 0.38, faded(color, Math.min(1, at * 6) * 1.5 * (1 - at)))
  })

/** Ticks of typing until the keys smoke, and until they burn a little: half a minute, and a whole one. */
export const SMOKE = 200
export const BURN = 400

/** Keys that have had too much of it. In the desk's own cells. */
export const hotKeys = (tick: number): Shape[] => {
  const smoke = Math.min(1, Math.max(0, (tick - SMOKE) / 60))
  const burn = Math.min(1, Math.max(0, (tick - BURN) / 40))

  return [
    ...(smoke === 0
      ? []
      : Array.from({ length: 10 }, (_, i) => {
          const at = (tick / 18 + i / 10) % 1
          const w = 0.5 + at * 1.3

          return block(28.9 + ((i * 7) % 10) * 0.93 + Math.sin(at * 5 + i) * 0.5, 7.3 - at * 3.6, w, w / 2, faded('#8d8d92', 0.5 * smoke * Math.min(1, at * 5) * (1 - at)))
        })),
    ...(burn === 0
      ? []
      : [28.9, 30.4, 32.9, 35.4, 37].flatMap((x, i) => {
          // Low in the middle, so that its face stays free.
          const high = (i === 0 || i === 4 ? 1.05 : 0.6) * burn * (0.75 + 0.25 * Math.sin(tick * 2.1 + i * 2.3) + 0.12 * Math.sin(tick * 5.3 + i))
          const lean = Math.sin(tick * 1.7 + i * 1.9) * 0.14

          return [
            { x: x - 0.45, y: 7.5 - high * 0.45, w: 0.9, h: high * 0.45, color: '#f0572a' },
            { x: x - 0.32 + lean, y: 7.5 - high * 0.8, w: 0.64, h: high * 0.36, color: '#ff8a2b' },
            { x: x - 0.14 + lean * 2, y: 7.5 - high, w: 0.28, h: high * 0.22, color: '#ffb93d' },
            { x: x - 0.2, y: 7.5 - high * 0.36, w: 0.4, h: high * 0.36, color: '#ffe27a' },
          ]
        })),
  ]
}
