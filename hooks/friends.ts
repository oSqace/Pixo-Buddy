import { mouse, runningMouse } from './extra'
import { blocksOf } from './pixels'
import type { Block, Shape } from './pixels'
import { faded } from './sparkle'

// Its friends, in the same blocks as itself. One after another comes to see it at its desk, and sits on the screen.
// E are the eyes: they blink.
type Friend = { rows: readonly string[]; inks: Record<string, string>; skin: string; top: string; eyes?: string; face?: string }

const EYE = '#2b1d17'

const FRIENDS: readonly Friend[] = [
  // Boingo, a frog.
  {
    rows: [' GG    GG ', ' EG    GE ', 'GGGGGGGGGG', 'GPKKKKKKPG', 'GGLLLLLLGG', ' gg    gg '],
    inks: { G: '#5fbf5a', g: '#3f9343', L: '#c9eeb0', P: '#f2a0b5' },
    skin: '#5fbf5a',
    top: '#3f9343',
  },
  // Bitbot, a robot.
  {
    rows: ['    RR    ', ' SSSSSSSS ', ' SDDDDDDS ', 'SSDEDDEDSS', ' SDDCCDDS ', ' SSSSSSSS ', '  ss  ss  '],
    inks: { S: '#b4bcc8', s: '#838c9b', D: '#1f2633', C: '#5fe0f0', R: '#ef5b5b', E: '#5fe0f0' },
    skin: '#1f2633',
    top: '#ef5b5b',
    face: '#b4bcc8',
    eyes: '#1f7f95',
  },
  // Toasty, a slice of toast.
  {
    rows: [' CCCCCCCC ', 'CCTTTTTTCC', ' CTTTTTTC ', ' CTETTETC ', ' CPTKKTPC ', ' CCCCCCCC ', '  cc  cc  '],
    inks: { C: '#b9793e', c: '#8f5a2b', T: '#f3d59a', P: '#f2a08a' },
    skin: '#f3d59a',
    top: '#b9793e',
  },
  // Spooki, a ghost.
  {
    rows: ['   VVVV   ', ' VVVVVVVV ', ' VVEVVEVV ', 'VVVEVVEVVV', ' VPVKKVPV ', ' VVVVVVVV ', ' vv vv vv '],
    inks: { V: '#d9d2f5', v: '#b3a8e0', P: '#f2a0b5' },
    skin: '#d9d2f5',
    top: '#b3a8e0',
  },
  // Shroomi, a mushroom.
  {
    rows: ['   RRRR   ', ' RRWWRRRR ', 'RRRWWRRWWR', 'rrrrrrrrrr', ' CCECCECC ', ' CCCCCCCC ', '  cc  cc  '],
    inks: { R: '#d9443f', r: '#a93230', W: '#ffffff', C: '#f3e3c6', c: '#d3bd98' },
    skin: '#f3e3c6',
    top: '#d9443f',
  },
  // Waddle, a penguin.
  {
    rows: ['   BBBB   ', ' BBBBBBBB ', ' BWEWWEWB ', ' BWWOOWWB ', 'BBWWWWWWBB', ' BWWWWWWB ', '  OO  OO  '],
    inks: { B: '#35507a', W: '#ffffff', O: '#f2a33a' },
    skin: '#ffffff',
    top: '#35507a',
  },
  // Axo, an axolotl.
  {
    rows: ['M  M    M  M', ' MPPPPPPPPM ', 'MMPPPPPPPPMM', ' MPPEPPEPPM ', 'M PRPKKPRP M', '  PPPPPPPP  ', '  pp    pp  '],
    inks: { P: '#f7a8c4', p: '#d97fa3', M: '#e0527f', R: '#ee7ba0' },
    skin: '#f7a8c4',
    top: '#e0527f',
  },
]

/** With the mouse that naps on the screen. */
const GUESTS = FRIENDS.length + 1

/** Their faces, small: for the helpers on its screen. */
export const FACES = FRIENDS.map(({ skin, face = skin, top, eyes = EYE }) => ({ color: face, top, eyes }))

/** Its desk stands for so many ticks before the first one comes, and each stays for so many: 4 and 15 seconds. */
const COMING = 50
const STAY = 100
/** So many ticks a hop up there or away takes. */
const HOP = 4

/** How many have come by the time its desk is so old. */
export const guestsIn = (age: number) => (age <= COMING ? 0 : 1 + Math.floor((age - COMING) / STAY))

const clamp = (n: number) => Math.min(1, Math.max(0, n))

/** Their blocks, reckoned once. */
const known = new Map<Friend, Block[]>()
const blocks = (friend: Friend): Block[] => {
  const all = known.get(friend) ?? blocksOf(friend.rows)
  known.set(friend, all)

  return all
}

/** One of them, its feet at `bottom`; x is its middle. */
const drawn = (friend: Friend, x: number, bottom: number, isBlinking: boolean): Shape[] => {
  const { rows, inks, skin } = friend

  return blocks(friend).map(({ ink, x: left, y, w, h }) => ({
    x: x + (left - rows[0]!.length / 2) * 0.5,
    y: bottom - (rows.length - y) * 0.25,
    w: w * 0.5,
    h: h * 0.25 + 0.02,
    color: ink === 'E' && isBlinking ? skin : (inks[ink] ?? EYE),
  }))
}
/** Whoever is on the screen when its desk is `age` ticks old; `first` is whose turn it was. In the desk's own cells. */
export const visiting = (age: number, first: number): Shape[] => {
  const came = guestsIn(age)
  if (came === 0) return []
  const who = (first + came - 1) % GUESTS
  const since = (age - COMING) % STAY
  const share = clamp(since / HOP)
  const left = clamp((STAY - since) / HOP)
  const friend = FRIENDS[who]
  // The mouse comes and goes by itself; some of it is half clear already.
  if (friend === undefined) {
    return left === 1 ? mouse(since) : mouse(since).map(one => ({ ...one, x: one.x + (1 - left) * 4, color: faded(one.color.slice(0, 7), left * 2) }))
  }
  // It jumps up from the side, now and then hops for joy, and jumps off again.
  const joy = since % 34
  const up =
    share < 1
      ? Math.sin(Math.PI * share) * 1.6 - (1 - share) * 1.2
      : left < 1
        ? Math.sin(Math.PI * left) * 1.4 - (1 - left) * 1.2
        : joy > 20 && joy < 26
          ? Math.abs(Math.sin((Math.PI * (joy - 20)) / 3)) * 0.35
          : 0
  const aside = share < 1 ? -(1 - share) * 5 : left < 1 ? (1 - left) * 4 : 0

  return drawn(friend, 20 + aside, 4.42 - up, since % 30 > 27.5).map(one => ({ ...one, color: faded(one.color, Math.min(share, left) * 2) }))
}

/** The work done, it hops off to the `way` side; x is where it was, y the ground. */
export const leaving = (seed: number, x: number, y: number, way: number, age: number, life: number): Shape[] => {
  const friend = FRIENDS[seed % GUESTS]
  if (friend === undefined) return runningMouse(x, y, way, age, life)
  // Down from where the screen was, and then in hops.
  const down = clamp(age / 12)
  const up = down < 1 ? (1 - down * down) * 4.4 : Math.abs(Math.sin(((age - 12) * Math.PI) / 11)) * 1.1

  return drawn(friend, x + way * age * 0.3, y - up, false).map(one => ({ ...one, color: faded(one.color, (life - age) / 14) }))
}
