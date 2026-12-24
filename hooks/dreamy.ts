import type { Shape } from './pixels'
import { chance } from './scene'
import { faded } from './sparkle'

/** What goes on in a dream, in the figure's own pixels round the middle of its cloud; `at` is 0 to 40 ticks. */
export type Scene = {
  /** The light it throws on the night. */
  tint: string
  /** How the picture itself moves: aside, up or down, and how wide it is. */
  move?: (at: number) => { x?: number; y?: number; wide?: number }
  behind?: (at: number) => Shape[]
  front?: (at: number) => Shape[]
}

const TAU = Math.PI * 2
const part = (n: number) => n - Math.floor(n)
const many = (n: number, one: (i: number) => Shape[]): Shape[] => Array.from({ length: n }, (_, i) => one(i)).flat()
/** Its middle at x, y. */
const dot = (x: number, y: number, w: number, h: number, color: string, light = 1): Shape[] =>
  light <= 0.03 ? [] : [{ x: x - w / 2, y: y - h / 2, w, h, color: light >= 1 ? color : faded(color, light) }]
/** Four points that shine up and go, `share` 0 to 1. */
const shine = (x: number, y: number, size: number, share: number, color: string): Shape[] => {
  const much = Math.sin(Math.PI * Math.min(1, Math.max(0, share)))

  return much < 0.15 ? [] : [...dot(x, y, size * much, 1, color), ...dot(x, y, 1, size * much, color)]
}
const steam = (at: number): Shape[] =>
  many(3, i => {
    const up = part(at / 20 + i / 3)

    return dot((i - 1) * 3 + Math.sin(up * 7 + i) * 0.8, -4 - up * 8, 1, 2, '#cfc8ec', Math.sin(Math.PI * up))
  })
/** Something that falls out of the cloud, down past it. */
const falling = (n: number, at: number, w: number, h: number, colors: readonly string[], ticks = 18, sway = 0): Shape[] =>
  many(n, i => {
    const turn = at / ticks + i / n
    const down = part(turn)
    const luck = chance(i * 3.7 + Math.floor(turn) * 5.1)

    return dot((luck - 0.5) * 15 + Math.sin(down * 9 + i * 2) * sway, 4 + down * down * 9 + down * 4, w, h, colors[i % colors.length]!, Math.min(1, down * 6, 3 * (1 - down)))
  })

const PARTY = ['#f6c945', '#7cc4f2', '#ef7fa0', '#a5d98c', '#f08a24']

/** In the order of DREAMS. */
export const SCENES: readonly Scene[] = [
  // Pizza: it steams, and its cheese drips.
  {
    tint: '#f6c945',
    behind: steam,
    front: at => {
      const long = part(at / 16)

      return [...dot(-2.5, 1 + long * 1.2, 1, 1 + long * 2.4, '#f6c945'), ...dot(2.5, 1.5 + part(at / 16 + 0.5) * 6, 1, 1, '#f6c945', 2 - part(at / 16 + 0.5) * 2)]
    },
  },
  // The coin turns, and more of them fall out of the cloud.
  {
    tint: '#f6c945',
    move: at => ({ wide: 0.2 + 0.8 * Math.abs(Math.cos((at / 20) * TAU / 2)) }),
    front: at => [...falling(5, at, 2, 2, ['#f6c945', '#c8901f']), ...shine(5.5, -4, 5, part(at / 10) * 1.6, '#f0a92e')],
  },
  // The fish swims, and blows bubbles.
  {
    tint: '#4a86d8',
    move: at => ({ x: Math.sin((at / 20) * TAU) * 2, y: Math.sin((at / 10) * TAU) * 0.6 }),
    behind: at => many(3, i => dot(-6 + i * 6, 5 + Math.sin(at * 0.4 + i) * 0.3, 4, 1, '#7cc4f2')),
    front: at =>
      many(4, i => {
        const up = part(at / 18 + i / 4)

        return dot(6.5 + Math.sin(up * 8 + i) * 1.2, -up * 11, 1 + (i % 2), 1 + (i % 2), '#7cc4f2', 2.5 * (1 - up))
      }),
  },
  // The burger hops, and loses its seeds.
  {
    tint: '#f08a24',
    move: at => ({ y: -Math.abs(Math.sin((at / 20) * TAU)) * 1.8, wide: 1.08 - Math.abs(Math.sin((at / 20) * TAU)) * 0.1 }),
    behind: steam,
    front: at => falling(4, at, 1, 1, ['#fff3d6', '#4aa35a'], 14),
  },
  // Notes flutter down, and there is always one more.
  {
    tint: '#4aa35a',
    front: at => [...falling(6, at, 4, 2, ['#4aa35a', '#a5d98c', '#2f7a43'], 24, 2.5), ...shine(-5.5, -4, 5, part(at / 12) * 1.6, '#c8901f')],
  },
  // The ice cream melts, in the cold.
  {
    tint: '#ef7fa0',
    front: at => [
      ...dot(-2.5, 0.4 + part(at / 18) * 1.5, 1, 1 + part(at / 18) * 3, '#ef7fa0'),
      ...dot(2.5, 1 + part(at / 18 + 0.4) * 8, 1, 1, '#ef7fa0', 2 - part(at / 18 + 0.4) * 2),
      ...many(3, i => shine([-6.5, 6.5, 7][i]!, [-2, -4, 3][i]!, 3, part(at / 12 + i / 3) * 1.5, '#5fb4ea')),
    ],
  },
  // It snows sprinkles on the donut.
  {
    tint: '#ef7fa0',
    move: at => ({ y: Math.sin((at / 20) * TAU) * 0.5 }),
    front: at =>
      many(8, i => {
        const down = part(at / 16 + i / 8)

        return dot((chance(i * 4.3) - 0.5) * 17, -9 + down * 19, i % 2 === 0 ? 2 : 1, i % 2 === 0 ? 1 : 2, PARTY[i % 5]!, Math.min(1, down * 6, 5 * (1 - down)))
      }),
  },
  // A light runs over the diamond, and it flashes all round.
  {
    tint: '#7cc4f2',
    move: at => ({ y: Math.sin((at / 20) * TAU) * 0.5 }),
    front: at => {
      const run = part(at / 13) * 2

      return [
        ...(run < 1 ? many(3, i => dot(-4 + run * 7 - i, -2.5 + i, 1, 1, '#ffffff')) : []),
        ...many(4, i => shine([-7, 7, -5, 5.5][i]!, [-3, -4, 4, 3][i]!, 5, part(at / 13 + i / 4) * 2, '#4aa0e6')),
      ]
    },
  },
  // The present shakes, and then: surprise.
  {
    tint: '#d9443f',
    move: at => (at < 16 ? { x: Math.sin(at * 2.2) * Math.min(1, at / 10) * 0.8 } : { y: -Math.max(0, Math.sin(((at - 16) / 5) * Math.PI)) * (at < 21 ? 2 : 0) }),
    front: at => {
      const since = part(Math.max(0, at - 16) / 12)
      if (at < 16) return []

      return many(12, i => {
        const way = (i - 5.5) / 5.5

        return dot(way * 11 * (1 - (1 - since) ** 2), -4 - Math.sin(Math.PI * Math.min(1, since * 1.1)) * (3 + chance(i * 2.9) * 8) + since * since * 9, 1 + (i % 2), 1, PARTY[i % 5]!, 2.5 * (1 - since))
      })
    },
  },
  // Its buttons are pressed, and points go up.
  {
    tint: '#9298ad',
    move: at => ({ x: Math.sin(at * 1.6) * 0.25 }),
    front: at => {
      const beat = Math.floor(at / 3)
      const [x, y] = ([[3, -1], [4, 0], [3, 2], [-3, 0]] as const)[beat % 4]!
      const up = part(at / 10)

      return [
        ...dot(x, y, 1, 1, '#ffffff'),
        ...many(2, i => {
          const rise = part(up + i / 2)

          return [...dot(i === 0 ? -6 : 6.5, -2 - rise * 7, 3, 1, '#4aa35a', 2.5 * (1 - rise)), ...dot(i === 0 ? -6 : 6.5, -2 - rise * 7, 1, 3, '#4aa35a', 2.5 * (1 - rise))]
        }),
      ]
    },
  },
  // The rocket shakes, smokes, and off it goes, out of the cloud.
  {
    tint: '#f08a24',
    move: at => ({ x: at < 24 ? Math.sin(at * 2.6) * 0.3 : 0, y: at < 24 ? 0 : -((at - 24) ** 2) * 0.13 }),
    behind: at => {
      const y = at < 24 ? 0 : -((at - 24) ** 2) * 0.13
      const long = 1 + Math.abs(Math.sin(at * 1.9)) * 2 + (at < 24 ? 0 : 3)

      return [
        ...dot(0, y + 4 + long / 2, 3, long, '#f08a24'),
        ...dot(0, y + 4 + long / 3, 1, long * 0.7, '#ffe07a'),
        ...many(6, i => {
          const out = part(at / 12 + i / 6)

          return dot((i % 2 === 0 ? 1 : -1) * (1 + out * 6), 5 + (i % 3) * 0.6 - out * 0.5, 2 + out, 1 + out, '#b9b0dd', (at > 34 ? (40 - at) / 6 : 1) * 1.6 * (1 - out))
        }),
      ]
    },
  },
]