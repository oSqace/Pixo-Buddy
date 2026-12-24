import type { Shape } from './pixels'
import { chance } from './scene'
import { block, faded, glow, stamp, twinkle } from './sparkle'

/** From this much bounce on it burns when it is fast: level 8. */
export const HOT = 85

const HEAT = ['#d8402a', '#ff7a2b', '#ffb93d', '#fff0b0']

/** The tail of a comet, in squares of flame behind it; x, y is its middle. As sky.ts does it higher up. */
export const comet = (x: number, y: number, speedX: number, speedUp: number, age: number): Shape[] => {
  const fast = Math.hypot(speedX, speedUp * 2)
  const force = Math.min(1, fast - 2)
  if (force <= 0) return []
  const toX = speedX / fast
  const toUp = (speedUp * 2) / fast
  const beat = Math.floor(age / 2)
  const shapes: Shape[] = []
  for (let cell = 0; cell < 9; cell += 1) {
    for (let lane = -3; lane <= 3; lane += 1) {
      const heat = 1 - cell / 9 - Math.abs(lane) * 0.13 + (chance(cell * 7.3 + lane * 3.1 + beat * 1.7) - 0.5) * 0.6
      if (heat < 0.12) continue
      const back = 2 + (cell + 0.5) * 1.1
      const beside = lane * 1.1
      const color = HEAT[heat > 0.75 ? 3 : heat > 0.5 ? 2 : heat > 0.28 ? 1 : 0]!
      shapes.push(block(x - toX * back - toUp * beside, y - (-toUp * back + toX * beside) / 2, 1.1, 0.55, faded(color, Math.min(1, heat * 1.6) * force)))
    }
  }

  return shapes
}

/** The ring it leaves where it is let go with a swing; x, y is where its middle was. */
export const boom = (x: number, y: number, age: number, life: number): Shape[] => {
  const wide = 3 + age * 0.8

  return Array.from({ length: 32 }, (_, i) => {
    const turn = (2 * Math.PI * i) / 32
    const size = Math.max(0.6, (wide * Math.PI) / 18)

    return block(x + Math.cos(turn) * wide, y + (Math.sin(turn) * wide) / 2, Math.abs(Math.sin(turn)) * size + 0.4, (Math.abs(Math.cos(turn)) * size) / 2 + 0.2, faded('#eef6fb', 0.9 * (1 - age / life)))
  })
}

/** A sparkle it loses while it is carried: where, and how many steps ago. */
export type Crumb = { x: number; y: number; age: number; seed: number }
export const CRUMBLING = 34

export const crumbs = (all: readonly Crumb[], share: number): Shape[] =>
  all.flatMap(({ x, y, age, seed }) => {
    const at = (age + share) / CRUMBLING
    const size = (0.6 + chance(seed) * 0.6) * Math.sin(Math.PI * Math.min(1, 0.15 + at * 0.85))
    if (size < 0.08) return []

    return twinkle(x + (chance(seed + 3) - 0.5) * 7 + Math.sin(at * 5 + seed) * 0.4, y + (chance(seed + 5) - 0.5) * 2 + at * at * 3.2, size, faded(chance(seed + 7) < 0.5 ? '#ffe680' : '#ffc46b', 1.6 * (1 - at)))
  })

const SPIRAL = [' XXXX ', 'X    X', 'X XX X', 'X X  X', 'X  XX ', ' X    ']

/** Three spirals going round over its head, `left` steps before it feels well again; y is the top of its head. */
export const dizzy = (x: number, y: number, time: number, left: number): Shape[] =>
  [0, 1, 2].flatMap(i => {
    const turn = time * 0.09 + (i * 2 * Math.PI) / 3
    const near = 0.8 + 0.2 * Math.sin(turn)
    const size = 0.27 * near

    return stamp(SPIRAL, x + Math.cos(turn) * 4 - size * 3, y - 1.15 + Math.sin(turn) * 0.45 - size * 1.5, size, faded(['#c79bff', '#8fd3ff', '#ffd45e'][i]!, Math.min(1, left / 20) * near))
  })

/** A ball of fire that turns into smoke; x, y is where it hit. */
export const explosion = (x: number, y: number, seed: number, share: number): Shape[] => {
  const out = 1 - (1 - share) ** 3

  return Array.from({ length: 11 }, (_, i) => {
    const luck = (n: number) => chance(seed + i * 4.3 + n * 29)
    const turn = Math.PI * (0.02 + (0.96 * (i + luck(0))) / 11)
    const far = (3.5 + luck(1) * 6.5) * out
    const w = (2.6 + luck(2) * 2.2) * Math.min(1, 0.3 + share * 5) * (1 - share * 0.45)
    const heat = 1 - share * 1.7 - luck(3) * 0.25
    const color = heat > 0.62 ? '#fff0b0' : heat > 0.4 ? '#ffb93d' : heat > 0.18 ? '#ff6a2b' : heat > 0 ? '#a8432c' : '#77706c'
    const atX = x + Math.cos(turn) * far
    const atY = y - w / 4 - (Math.sin(turn) * far) / 2 - share * share * 1.4
    const paint = faded(color, 0.9 * Math.min(1, 2.2 * (1 - share)))

    return [block(atX, atY - w * 0.17, w * 0.62, w * 0.11, paint), block(atX, atY, w, w * 0.23, paint), block(atX, atY + w * 0.17, w * 0.62, w * 0.11, paint)]
  }).flat()
}

const PETALS = ['#ef5b7b', '#f6c945', '#a77be0', '#ffffff', '#5fa8ea']

/** Little flowers that grow beside it where it has come down softly, and go again. */
export const flowers = (x: number, y: number, seed: number, age: number, life: number): Shape[] =>
  [-9.4, -7.2, -5.6, 5.8, 7.6, 9.6].flatMap((home, i) => {
    const luck = (n: number) => chance(seed + i * 3.9 + n * 31)
    const grown = Math.max(0, Math.min(1, (age - luck(0) * 18) / 26, (life - age) / 22))
    if (grown <= 0) return []
    const smooth = grown * grown * (3 - 2 * grown)
    const tall = (0.75 + luck(1) * 0.75) * smooth
    const sway = Math.sin(age * 0.06 + i * 1.7) * 0.16 * smooth
    const at = x + home + (luck(2) - 0.5) * 0.8
    const open = Math.max(0, Math.min(1, grown * 2 - 1))
    const petal = 0.42 * open
    const color = PETALS[Math.floor(luck(3) * PETALS.length)] ?? '#ef5b7b'
    const top = y - tall

    return [
      { x: at - 0.09 + sway / 2, y: top, w: 0.18, h: tall, color: faded('#4aa35a', 1) },
      { x: at + (i % 2 === 0 ? 0.05 : -0.5) + sway / 2, y: y - tall * 0.45, w: 0.45 * smooth, h: 0.12, color: faded('#6bbf78', 1) },
      ...(petal < 0.05
        ? []
        : [
            block(at + sway - petal, top, petal, petal / 2, faded(color, 1)),
            block(at + sway + petal, top, petal, petal / 2, faded(color, 1)),
            block(at + sway, top - petal / 2, petal, petal / 2, faded(color, 1)),
            block(at + sway, top + petal / 2, petal, petal / 2, faded(color, 1)),
            block(at + sway, top, petal, petal / 2, faded('#f0a030', 1)),
          ]),
    ]
  })

/** Sheets that a draught lifts off its desk. In the desk's own cells. */
export const paper = (tick: number): Shape[] =>
  [0, 1, 2].flatMap(i => {
    const turn = tick / 34 + i / 3
    const at = turn - Math.floor(turn)
    const luck = (n: number) => chance(Math.floor(turn) * 5.1 + i * 2.7 + n * 13)
    const light = Math.min(1, at * 9, (1 - at) * 5)
    // Up first, then down in slower and slower swings.
    const x = 20 + luck(0) * 5 + at * (5 + luck(1) * 5) + Math.sin(at * 13) * 1.1
    const y = 7.3 - Math.sin(Math.min(1, at * 1.25) * Math.PI) * (2.8 + luck(2) * 1.4) + at * 1.1
    const flat = 0.35 + 0.65 * Math.abs(Math.cos(at * 11 + i))

    return [
      block(x, y, 1.25, 0.8 * flat, faded('#f4eee2', light)),
      block(x - 0.1, y - 0.17 * flat, 0.75, 0.08, faded('#8c8c8c', light)),
      block(x, y, 0.95, 0.08, faded('#8c8c8c', light)),
      block(x - 0.15, y + 0.17 * flat, 0.65, 0.08, faded('#8c8c8c', light)),
    ]
  })

const GLYPHS = [
  [' X ', 'X X', ' X '],
  [' X ', 'XX ', ' X '],
  ['XXX', '  X', ' X '],
  ['X X', ' X ', 'X X'],
  ['XX ', ' XX', 'X  '],
]

/** Green signs raining down behind it. In the desk's own cells. */
export const matrix = (tick: number): Shape[] =>
  Array.from({ length: 6 }, (_, column) => {
    const turn = tick / (22 + chance(column * 3.3) * 14) + chance(column * 7.7)
    const head = Math.floor((turn - Math.floor(turn)) * 13)

    return [0, 1, 2].flatMap(i => {
      const row = head - i
      const y = 0.2 + row * 0.6
      if (row < 0 || y > 7) return []
      const x = 27 + column * 2.2
      const color = faded(i === 0 ? '#d6ffe0' : '#4ade80', (0.9 - i * 0.28) * Math.min(1, (7.2 - y) / 1.5))
      // Only the first of each column is a sign; behind it there are plain squares.
      if (i > 0) return [block(x, y, 0.6, 0.3, color)]
      const glyph = GLYPHS[Math.floor(chance(row * 1.3 + column * 9.1 + Math.floor(tick / 6)) * GLYPHS.length)]!

      return stamp(glyph, x, y, 0.28, color)
    })
  }).flat()

/** It puts out its keys: they lie on the ground on its `way` side, and foam goes over them. x is its middle. */
export const foam = (x: number, y: number, way: number, age: number, life: number): Shape[] => {
  const light = Math.max(0, Math.min(1, (life - age) / 18))
  const isSpraying = age > 8 && age < 62
  const burn = Math.max(0, 1 - age / 46)
  const covered = Math.min(1, Math.max(0, (age - 12) / 46))
  const at = (far: number) => x + way * far

  return [
    block(at(12.5), y - 0.16, 7, 0.3, faded('#8c8c8c', light)),
    ...[0, 1, 2, 3, 4].map(i => block(at(9.9 + i * 1.3), y - 0.2, 0.85, 0.13, faded('#d3e6f5', light))),
    ...(burn > 0.03
      ? [0, 1, 2, 3].flatMap(i => {
          const high = 1.15 * burn * (0.75 + 0.25 * Math.sin(age * 0.45 + i * 2.3))

          return [
            block(at(10 + i * 1.7), y - 0.3 - high * 0.25, 0.9, high * 0.5, faded('#f0572a', light)),
            block(at(10 + i * 1.7), y - 0.3 - high * 0.68, 0.5, high * 0.36, faded('#ffb93d', light)),
          ]
        })
      : []),
    // What has landed on them.
    ...Array.from({ length: 8 }, (_, i) => {
      const w = (1.1 + chance(i * 3.1) * 0.9) * Math.max(0, Math.min(1, covered * 2.2 - i * 0.12))

      return w < 0.1 ? [] : glow(at(9.4 + ((i * 5) % 8) * 0.9), y - 0.28 - chance(i * 5.3) * 0.35, w, faded(i % 2 === 0 ? '#f3f8fb' : '#d5e2ea', light))
    }).flat(),
    // And what is on its way.
    ...(isSpraying
      ? Array.from({ length: 9 }, (_, i) => {
          const gone = (age / 11 + i / 9) % 1
          const w = 0.45 + gone * 0.9

          return block(at(7 + gone * 5.5), y - 1.55 + gone * gone * 1.1 + (chance(i * 2.9 + Math.floor(age / 11)) - 0.5) * gone * 1.1, w, w / 2, faded('#f3f8fb', 0.9 * (1 - gone * 0.5)))
        })
      : []),
    // The extinguisher in its hand.
    block(at(5.6), y - 1.05, 1.1, 1.3, faded('#d9443f', light)),
    block(at(5.6), y - 1.1, 1.1, 0.3, faded('#f4eee2', light)),
    block(at(5.6), y - 1.8, 0.6, 0.2, faded('#3b3b40', light)),
    block(at(6.3), y - 1.65, 1.1, 0.16, faded('#3b3b40', light)),
  ]
}

/** Now and then a shooting star over it while it sleeps, `age` ticks into that; y is the ground. */
export const shootingStar = (x: number, y: number, age: number): Shape[] => {
  const turn = Math.floor(age / 50)
  const at = (age - turn * 50 - 12 - chance(turn * 3.7) * 22) / 9
  if (age < 0 || at <= 0 || at >= 1) return []
  const way = chance(turn * 5.9) < 0.5 ? 1 : -1
  const light = Math.min(1, at * 5, (1 - at) * 3)
  const headX = x + way * (-14 + at * 28)
  const headY = y - 10.6 + at * 4 + chance(turn * 2.3) * 0.8

  return [
    ...Array.from({ length: 14 }, (_, i) => block(headX - way * i * 0.55, headY - i * 0.079, 0.6, 0.2 * (1 - i / 16), faded('#cfe6ff', light * 0.85 * (1 - i / 14)))),
    ...glow(headX, headY, 1.8, faded('#fff8dc', 0.2 * light)),
    ...twinkle(headX, headY, 1.3, faded('#fffbe6', light)),
  ]
}
