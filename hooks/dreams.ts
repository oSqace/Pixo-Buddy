import { SCENES } from './dreamy'
import { blocksOf } from './pixels'
import type { Shape } from './pixels'
import { block, faded, twinkle } from './sparkle'

const INK: Record<string, string> = {
  // The cloud and its shade, in the night's own colors.
  W: '#e6e2f8',
  S: '#b9b0dd',
  K: '#2b1d17',
  R: '#d9443f',
  r: '#a92f33',
  O: '#f08a24',
  Y: '#f6c945',
  y: '#c8901f',
  G: '#4aa35a',
  g: '#2f7a43',
  l: '#a5d98c',
  B: '#4a86d8',
  b: '#7cc4f2',
  N: '#7a4a2e',
  C: '#d99a55',
  P: '#ef7fa0',
  p: '#c9557c',
  D: '#4c5268',
  d: '#9298ad',
  H: '#ffffff',
}

// Everything in the pixels of the figure itself: half a cell wide and a quarter of one high.
const PX = 0.5
const PY = 0.25

const CLOUD = [
  '       WWWWW         ',
  '     WWWWWWWWW WWW   ',
  '   WWWWWWWWWWWWWWWW  ',
  '  WWWWWWWWWWWWWWWWWW ',
  ' WWWWWWWWWWWWWWWWWWW ',
  ' WWWWWWWWWWWWWWWWWWWW',
  'WWWWWWWWWWWWWWWWWWWWW',
  'WWWWWWWWWWWWWWWWWWWWW',
  'WWWWWWWWWWWWWWWWWWWWW',
  ' WWWWWWWWWWWWWWWWWWWW',
  ' WWWWWWWWWWWWWWWWWWS ',
  ' SWWWWWWWWWWWWWWWWS  ',
  '  SSWWWWWSSWWWWWSS   ',
  '    SSSSS  SSSSS     ',
]
/** The light round the cloud, a pixel or two wide: where its rows are, how wide and how high. */
const RIM = [[-7.5, 13, 1], [-6, 18, 2], [-0.5, 23, 9], [5, 20, 2], [6.5, 16, 1]] as const
const PUFFS = [
  [' WW ', 'WWWW', 'WWWS', ' SS '],
  ['WWW', 'WWS'],
  ['WW'],
]

/** What it dreams of: pictures of at most 11 by 9 pixels. */
export const DREAMS: readonly (readonly string[])[] = [
  // Pizza.
  ['CCCCCCCCCCC', 'YYYYYYYYYYY', ' YRRYYYRRY ', ' YRRYYYRRY ', '  YYYGYYY  ', '  YYRRYYY  ', '   YRRYY   ', '    YYY    ', '     Y     '],
  // A gold coin.
  ['   yyyyy   ', '  yYYYYYy  ', ' yYYyyyYYy ', ' yYyYYYYYy ', ' yYYyyYYYy ', ' yYYYYyYYy ', ' yYyyyYYYy ', '  yYYYYYy  ', '   yyyyy   '],
  // Fish.
  ['           ', '     BBB   ', 'B   BBBBB  ', 'BB BBBBBBB ', 'BBBBBBBBKBB', ' BBBbbBBBBB', 'BB BBbbBBB ', 'B   BBBBB  ', '     BB    '],
  // A burger.
  ['  CCCCCCC  ', ' CCHCCHCCC ', 'CCCCCHCCCCC', 'GGGGGGGGGGG', 'RRRRRRRRRRR', 'NNNNNNNNNNN', 'YYYNYYYYNYY', 'CCCCCCCCCCC', ' CCCCCCCCC '],
  // Money, a pile of it.
  ['ggggggggggg', 'gGGGlllGGGg', 'gGGlGGGGGGg', 'gGGGllGGGGg', 'gGGGGGlGGGg', 'gGGlllGGGGg', 'ggggggggggg', 'lllllllllll', 'ggggggggggg'],
  // Ice cream.
  ['   PPPPP   ', '  PPHPPPP  ', '  PPPPPPP  ', '  PPPPPPP  ', '  CCCCCCC  ', '   CNCNC   ', '   NCNCN   ', '    CNC    ', '     C     '],
  // A donut.
  ['           ', '  PPPPPPP  ', ' PPYPPPbPP ', 'PPPPPPPPPPP', 'PbPP   PPYP', 'PPPP   PPPP', 'PPPYPPPPPPP', ' CPPPPbPPC ', '  CCCCCCC  '],
  // A diamond.
  ['  bbbbbbb  ', ' bHHbbbbBb ', 'bHbbbbbbbBb', 'BBBBBBBBBBB', ' BbbbbbbBB ', '  BbbbbBB  ', '   BbbBB   ', '    BBB    ', '     B     '],
  // A present.
  ['   YY YY   ', '    YYY    ', 'RRRRRYRRRRR', 'RRRRRYRRRRR', 'rrrrrYrrrrr', ' RRRRYRRRR ', ' RRRRYRRRR ', ' RRRRYRRRR ', ' RRRRYRRRR '],
  // A game pad.
  ['           ', '  DDDDDDD  ', ' DDDDDDDDD ', 'DDdDDDDDRDD', 'DdddDDDYDbD', 'DDdDDDDDGDD', 'DDDDDDDDDDD', 'DDD     DDD', 'DD       DD'],
  // A rocket.
  ['     R     ', '    RRR    ', '    ddd    ', '   ddddd   ', '   ddBdd   ', '   ddddd   ', '  RdddddR  ', '  R OYO R  ', '    OY     '],
]

const parted = (rows: readonly string[]) => ({ wide: rows[0]!.length, tall: rows.length, blocks: blocksOf(rows).map(one => ({ ...one, ink: INK[one.ink]! })) })
const cloud = parted(CLOUD)
const mirrored = parted(CLOUD.map(row => [...row].reverse().join('')))
const puffs = PUFFS.map(parted)
const pictures = DREAMS.map(parted)

const clamp = (n: number) => Math.min(1, Math.max(0, n))
/** It pops up, a little too big at first. */
const popped = (at: number) => (at <= 0 ? 0 : at >= 1 ? 1 : 1 - (1 - at) ** 2 + Math.sin(Math.PI * at) * 0.15)

/** One picture round its middle, `size` of its full size. */
const put = ({ wide, tall, blocks }: ReturnType<typeof parted>, x: number, y: number, size: number, turned = 1): Shape[] =>
  size <= 0.05
    ? []
    : blocks.map(one => ({
        x: x + (one.x - wide / 2) * PX * size * turned,
        y: y + (one.y - tall / 2) * PY * size,
        // A little over, so that nothing shines through between two blocks.
        w: (one.w * PX * turned + 0.02) * size,
        h: (one.h * PY + 0.02) * size,
        color: one.ink,
      }))

/** How long it dreams of one thing, in ticks: six seconds. */
export const DREAMING = 40
const FALLEN_ASLEEP = 12

/** Which of its dreams it has; `seed` lets every nap begin with another. */
export const dreamAt = (age: number, seed: number) => {
  const turn = Math.floor(Math.max(0, age - FALLEN_ASLEEP) / DREAMING)

  return (((Math.floor(seed) + turn) * 5) % DREAMS.length + DREAMS.length) % DREAMS.length
}

/** A cloud with what it dreams of, on its `way` side; y is the ground, `left` the ticks until its nap ends. */
export const dream = (x: number, y: number, way: number, age: number, left: number, seed = 0): Shape[] => {
  const since = age - FALLEN_ASLEEP
  if (since <= 0) return []
  // It goes as it came: the cloud first, and then the puffs down to its head.
  const there = (late: number) => popped(Math.min(clamp((since - late) / 4), clamp((left - 6 + late) / 4)))
  const at = since % DREAMING
  const inside = popped(Math.min(clamp((at - (since < DREAMING ? 7 : 1)) / 4), clamp((DREAMING - at) / 2)))
  const drift = Math.sin(age * 0.09) * 0.12
  const middle = x + way * 8.4
  const top = y - 8.7 + drift
  const which = dreamAt(age, seed)
  const { tint, move, behind, front } = SCENES[which]!
  const { x: aside = 0, y: down = 0, wide = 1 } = move?.(at) ?? {}
  const size = Math.min(inside, there(5))
  const isOpen = there(5) >= 1
  // From the pixels of the dream to the bar's cells.
  const set = (all: Shape[] | undefined): Shape[] =>
    size < 0.6 || all === undefined ? [] : all.map(one => ({ ...one, x: middle + one.x * PX, y: top + one.y * PY, w: one.w * PX, h: one.h * PY }))
  // A new dream comes with a little burst in its color.
  const burst = (at - (since < DREAMING ? 7 : 1)) / 7

  return [
    ...(isOpen ? RIM.map(([y, w, h]) => block(middle, top + y * PY, w * PX, h * PY, faded(tint, (0.3 + Math.sin(age * 0.2) * 0.08) * size))) : []),
    ...put(puffs[2]!, x + way * 3.1, y - 4.75 + drift * 0.2, there(0)),
    ...put(puffs[1]!, x + way * 3.9, y - 5.6 + drift * 0.5, there(1.5)),
    ...put(puffs[0]!, x + way * 5.1, y - 6.55 + drift * 0.8, there(3)),
    ...put(way > 0 ? mirrored : cloud, middle, top, there(5)),
    ...set(behind?.(at)),
    ...put(pictures[which]!, middle + aside * PX, top - 0.05 + down * PY, size, wide),
    ...set(front?.(at)),
    ...(isOpen && burst > 0 && burst < 1
      ? Array.from({ length: 8 }, (_, i) => {
          const turn = ((i + 0.5) / 8) * Math.PI * 2
          const out = 1 - (1 - burst) ** 2

          return block(middle + Math.cos(turn) * (2 + out * 4.6), top + Math.sin(turn) * (0.9 + out * 1.9), PX * 1.4, PY * 1.4, faded(tint, 2 * (1 - burst)))
        })
      : []),
    // Stardust round the cloud.
    ...(isOpen
      ? [[-5.4, -1.5], [4.9, -1.9], [5.9, 0.9], [-1, -2.5], [-5.2, 1.6]].flatMap(([dx, dy], i) => {
          const light = Math.sin(age * 0.17 + i * 2.6)

          return light < 0.25 ? [] : twinkle(middle + dx!, top + dy!, 0.5 + light * 0.8, faded(i % 2 === 0 ? '#fffbe6' : tint, light))
        })
      : []),
  ]
}
