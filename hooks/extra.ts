import { building, BUILT } from './build'
import { sprite } from './pixels'
import type { Shape } from './pixels'
import { chance, dust } from './scene'
import { block, faded, glow, stamp, twinkle } from './sparkle'

const clamp = (n: number) => Math.min(1, Math.max(0, n))

/** Its desk folds up and is gone in a cloud, as far as it stood `at` ticks into the work; x is the figure's middle, y the ground. */
export const packing = (x: number, y: number, at: number, isRight: boolean, share: number): Shape[] => {
  const { behind, front } = building(Math.min(at, BUILT - 0.01), isRight)
  const middle = isRight ? 6.3 : -6.3
  const shut = clamp(share / 0.45)
  const left = 1 - shut * shut
  const desk =
    left < 0.03
      ? []
      : [...behind, ...front].map(one => ({
          ...one,
          x: x + middle + (one.x - 33 - middle) * (0.25 + 0.75 * left),
          y: y - (8.9 - one.y) * left,
          w: one.w * (0.25 + 0.75 * left),
          h: one.h * left,
        }))
  const cloud = clamp((share - 0.3) / 0.7)

  return [...desk, ...(cloud > 0 && cloud < 1 ? dust(x + middle, y, 1.1, cloud, 3) : [])]
}

const MOUSE_INK: Record<string, string> = { A: '#9aa1b2', a: '#7d8496', E: '#2b1d17', P: '#f2a0b5' }
const LYING = [' PP       ', ' PPAAAA   ', ' AAAAAAAA ', 'AEAAAAAAAA', 'PAAAAAAAAA']
const inked = (all: Shape[]): Shape[] => all.map(one => ({ ...one, color: MOUSE_INK[one.color] ?? one.color }))

/** A mouse that has come for a nap on the screen, unnoticed, `age` ticks ago. In the desk's own cells. */
export const mouse = (age: number): Shape[] => {
  if (age <= 0) return []
  const share = clamp(age / 4)
  // It jumps up from the side, and then breathes.
  const up = share < 1 ? Math.sin(Math.PI * share) * 1.6 - (1 - share) * 1.2 : 0
  const x = 16.6 - (1 - share) * 5
  const isShut = age % 40 > 26
  const wag = Math.sin(age * 0.35) * 0.3

  return [
    { x: x + 4.9, y: 4.24 - up, w: 1.5, h: 0.14, color: '#f2a0b5' },
    { x: x + 6.3, y: 3.95 - up - wag * 0.5, w: 0.3, h: 0.43 + wag * 0.5, color: '#f2a0b5' },
    ...inked(sprite(LYING, x, 4.42 - up)).map(one => (isShut && one.color === '#2b1d17' ? { ...one, y: one.y + 0.1, h: 0.08 } : one)),
  ].map(one => ({ ...one, color: faded(one.color, share * 2) }))
}

const RUNNING = [
  ['       PP ', '   AAAAPP ', '  AAAAAAEA', 'PPAAAAAAAP', '   A A A A'],
  ['       PP ', '   AAAAPP ', '  AAAAAAEA', 'PPAAAAAAAP', '    AA AA '],
]

/** Its work done, the mouse runs off to the `way` side; x is where it lay, y the ground. */
export const runningMouse = (x: number, y: number, way: number, age: number, life: number): Shape[] => {
  const down = clamp(age / 12)
  const at = x + way * age * 0.42
  const rows = RUNNING[Math.floor(age / 4) % 2]!

  return inked(sprite(way > 0 ? rows : rows.map(row => [...row].reverse().join('')), at - 2.5, y - (1 - down * down) * 4.4)).map(one => ({
    ...one,
    color: faded(one.color, (life - age) / 14),
  }))
}

/** From one pizza to the next, in ticks: three minutes. */
export const HUNGRY = 1200
const EATING = 62
const SLICE = ['CCCCCCC', 'YYRYYYY', ' YYYRY ', '  YRY  ', '  YYY  ', '   Y   ']
const SLICE_INK: Record<string, string> = { C: '#c98a4b', Y: '#f6c945', R: '#d9443f' }

/** A slice of pizza comes down to its mouth, and it eats it in four bites. In the desk's own cells. */
export const pizza = (tick: number): Shape[] => {
  const age = tick - Math.floor(tick / HUNGRY) * HUNGRY
  if (tick < HUNGRY || age >= EATING) return []
  const fall = clamp(age / 8)
  const bites = Math.max(0, Math.floor((age - 14) / 11))
  const isBiting = age > 14 && (age - 14) % 11 < 3
  const y = 5.9 - (1 - fall * fall) * 5 - (isBiting ? 0.12 : 0)
  const rows = SLICE.slice(0, Math.max(0, SLICE.length - Math.round(bites * 1.5)))
  const sinceBite = (age - 14) % 11
  const crumbs =
    bites < 1 || sinceBite > 7
      ? []
      : [0, 1, 2, 3, 4].map(i => {
          const at = sinceBite / 7

          return block(33 + (chance(i + bites * 7) - 0.5) * 5 * (0.4 + at), 7.1 + at * at * 1.2 - at * 0.5, 0.25, 0.13, faded('#f6c945', 1.5 * (1 - at)))
        })

  return [
    ...rows.flatMap((row, r) => [...row.matchAll(/([^ ])\1*/g)].map(run => ({ x: 31.25 + (run.index ?? 0) * 0.5, y: y + 0.85 + r * 0.25, w: run[0].length * 0.5, h: 0.26, color: faded(SLICE_INK[run[0][0]!]!, fall * 3) }))),
    ...crumbs,
  ]
}

/** Its parachute, open by `open`; x is its middle and y the top of its head. */
export const parachute = (x: number, y: number, open: number, age: number): Shape[] => {
  const sway = Math.sin(age * 0.09) * 0.7
  const wide = 0.3 + 0.7 * open
  const top = y - 1.1 - 2.9 * open
  const rows = [[3, 0.35], [4.6, 0.45], [5.6, 0.5], [6, 0.45]] as const
  let down = top
  const canopy = rows.flatMap(([half, tall]) => {
    const at = down
    down += tall * open

    return Array.from({ length: 6 }, (_, i) => {
      const w = (half * wide) / 3

      return { x: x + sway - half * wide + i * w, y: at, w: w + 0.02, h: tall * open + 0.02, color: i % 2 === 0 ? '#d9443f' : '#f4eee2' }
    })
  })
  const lines = [-5.4, -2, 2, 5.4].flatMap(aside =>
    Array.from({ length: 5 }, (_, i) => {
      const at = (i + 0.5) / 5

      return block(x + (sway + aside * wide) * (1 - at) + Math.sign(aside) * 2.6 * at, down + (y + 0.1 - down) * at, 0.16, (y + 0.1 - down) / 5 + 0.05, '#b9b2a8')
    }),
  )

  return [...lines, ...canopy].filter(one => one.h > 0 && one.w > 0)
}

const DIGITS = ['XXXX XX XX XXXX', ' X XX  X  X XXX', 'XXX  XXXXX  XXX', 'XXX  XXXX  XXXX', 'X XX XXXX  X  X', 'XXXX  XXX  XXXX', 'XXXX  XXXX XXXX', 'XXX  X  X  X  X', 'XXXX XXXXX XXXX', 'XXXX XXXX  XXXX']
const glyph = (all: string) => Array.from({ length: 5 }, (_, row) => all.slice(row * 3, row * 3 + 3))
const TIMES = ['   ', 'X X', ' X ', 'X X', '   ']
const HEATS = ['#ffd45e', '#ff9a3d', '#ff6b81', '#c79bff', '#6fd3ff']

/** How often it has bounced, popping up where it did. */
export const combo = (x: number, y: number, count: number, age: number, life: number): Shape[] => {
  const pop = age < 5 ? 0.5 + (age / 5) * 0.8 : 1 + 0.3 * Math.max(0, 1 - (age - 5) / 5)
  const size = 0.42 * pop * (1 + Math.min(0.5, count * 0.03))
  const signs = [TIMES, ...[...String(count)].map(one => glyph(DIGITS[Number(one)]!))]
  const wide = (signs.length * 4 - 1) * size
  const color = HEATS[Math.min(HEATS.length - 1, Math.floor((count - 2) / 2))]!
  const top = y - age * 0.03

  return [0.22, 0].flatMap(off =>
    signs.flatMap((sign, i) => stamp(sign, x - wide / 2 + i * 4 * size + off, top + off / 2, size, faded(off > 0 ? '#2b1d17' : color, (life - age) / 10))),
  )
}

/** Light snow over the whole bar. */
export const snow = (columns: number, rows: number, tick: number): Shape[] =>
  Array.from({ length: Math.min(18, Math.max(6, Math.round(columns / 7))) }, (_, i) => {
    const turn = tick / (70 + chance(i * 3.1) * 50) + chance(i * 7.7)
    const at = turn - Math.floor(turn)
    const size = 0.3 + chance(i * 5.3) * 0.25

    return block(chance(i * 2.3 + Math.floor(turn) * 1.9) * columns + Math.sin(at * 9 + i) * 1.1, at * (rows - 0.2), size, size / 2, faded('#e6f1fa', 0.75 * Math.min(1, at * 6, (1 - at) * 8)))
  })

const FLAMES = [
  ['   R   ', '  RR   ', '  ROR  ', ' ROOR R', ' ROYORR', 'ROYYYOR', 'ROYYYOR'],
  ['    R  ', '   RR  ', '  ROR  ', 'R ROOR ', 'RROYOR ', 'ROYYYOR', 'ROYYYOR'],
  ['  R    ', '  RR R ', ' RROR  ', ' ROOR  ', 'RROYOR ', 'ROYYYOR', 'ROYYYOR'],
]
const FIRE: Record<string, string> = { R: '#f0572a', O: '#ff9a3d', Y: '#ffe07a' }

/** A small fire on its `way` side with a marshmallow over it, there by `much`; x is the figure's middle, y the ground. */
export const campfire = (x: number, y: number, way: number, age: number, much: number): Shape[] => {
  if (much <= 0) return []
  const at = x + way * 10
  const rows = FLAMES[Math.floor(age / 1.4) % 3]!
  const beat = 0.85 + Math.sin(age * 0.7) * 0.1
  const roast = clamp(age / 90)
  const tip = at - way * 1.2

  return [
    ...glow(at, y - 1, 13 * beat, faded('#ff9a3d', 0.07 * much)),
    ...glow(at, y - 0.9, 8 * beat, faded('#ffb95e', 0.1 * much)),
    { x: at - 2.2, y: y - 0.3, w: 4.4, h: 0.3, color: faded('#8a5a3a', much) },
    { x: at - 1.5, y: y - 0.52, w: 3, h: 0.24, color: faded('#6d452b', much) },
    ...rows.flatMap((row, r) =>
      [...row.matchAll(/([^ ])\1*/g)].map(run => ({
        x: at - 1.75 + (run.index ?? 0) * 0.5,
        y: y - 0.5 - (7 - r) * 0.26 * much,
        w: run[0].length * 0.5,
        h: 0.28 * much,
        color: FIRE[run[0][0]!]!,
      })),
    ),
    // Embers.
    ...[0, 1, 2, 3].map(i => {
      const up = (age / 14 + i / 4) % 1

      return block(at + Math.sin(up * 6 + i * 2) * 0.9, y - 2.2 - up * 3.2, 0.24, 0.12, faded('#ffb93d', much * 1.3 * (1 - up)))
    }),
    // The stick in its hand, in steps, and what is on it.
    ...[0, 1, 2, 3, 4].map(i => block(x + way * (5 + i * 0.85), y - 1.95 - i * 0.17, 0.9, 0.13, faded('#8a5a3a', much))),
    block(tip, y - 2.85, 0.95, 0.5, faded(roast < 0.4 ? '#fbf6ec' : roast < 0.75 ? '#ecd0a0' : '#c98a4b', much)),
  ]
}

const MOON = ['  XXX ', ' XX   ', 'XX    ', 'XX    ', ' XX  X', '  XXX ']

/** The moon that has come up over it, on its `way` side. */
export const moon = (x: number, y: number, way: number, age: number, left: number): Shape[] => {
  const up = clamp(age / 24)
  const light = Math.min(up, clamp(left / 10))
  if (light <= 0) return []
  const middle = x + way * 5
  const top = y - 12.4 + (1 - up) ** 2 * 5

  return [
    ...glow(middle, top + 0.75, 5.4, faded('#ffe9a8', 0.09 * light)),
    ...stamp(MOON, middle - 1.35, top, 0.45, faded('#ffe9a8', light)),
    ...[0, 1].flatMap(i => twinkle(middle + way * (i === 0 ? -3 : 0.6), top + (i === 0 ? 0.2 : 2.3), 0.5 + 0.35 * Math.sin(age * 0.3 + i * 2), faded('#fffbe6', 0.8 * light))),
  ]
}

const CLOCK = ['RR   RR', 'R RRR R', ' RWWWR ', 'RWWKWWR', 'RWWKKWR', 'RWWWWWR', ' RWWWR ', '  RRR  ', ' R   R ']
const CLOCK_INK: Record<string, string> = { R: '#d9443f', W: '#f4eee2', K: '#2b1d17' }

/** An alarm clock beside it, that rings and shakes and hops; x is the figure's middle. */
export const alarm = (x: number, y: number, way: number, age: number, life: number): Shape[] => {
  const light = Math.min(clamp(age / 5), clamp((life - age) / 10))
  const rings = age > 4 && age < life - 14
  const shake = rings ? Math.sin(age * 2.4) * 0.28 : 0
  const at = x + way * 8 + shake
  const bottom = y - (rings ? Math.abs(Math.sin(age * 0.5)) * 0.4 : 0)

  return [
    ...CLOCK.flatMap((row, r) => [...row.matchAll(/([^ ])\1*/g)].map(run => ({ x: at - 1.4 + (run.index ?? 0) * 0.4, y: bottom - (9 - r) * 0.2, w: run[0].length * 0.4, h: 0.21, color: faded(CLOCK_INK[run[0][0]!]!, light) }))),
    ...(rings
      ? [-1, 1].flatMap(side => [0, 1].map(i => block(at + side * (2.1 + i * 0.7 + ((age / 5) % 1) * 0.4), bottom - 1.5 - i * 0.12, 0.24, 0.5 + i * 0.3, faded('#ffd45e', light * (1 - i * 0.35)))))
      : []),
  ]
}
