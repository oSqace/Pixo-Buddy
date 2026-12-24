import type { Activity } from '../types'
import { FACES } from './friends'
import { rect, sprite } from './pixels'
import type { Shape } from './pixels'
import { STILL } from './scene'
import type { View } from './scene'

const HAND = '#5a4ca3'
const INKS = ['V', 'b', 'G', 'O', 'P', 'Y']

const inkOf = (n: number) => INKS[n % INKS.length] ?? 'b'

/** The screen's glass, in one color. */
const glass = (color: string) => rect(15.4, 4.6, 9.2, 2.25, color)

/** Up and down again: 0 to `most` and back. */
const swing = (n: number, most: number) => most - Math.abs((n % (2 * most)) - most)

/** Three dots that rise one after another, under a few stars. */
const thinking = (done: number): Shape[] => [
  glass('#241f3a'),
  ...[0, 1, 2, 3, 4].map(i => rect(15.9 + ((i * 37) % 17) * 0.5, 4.75 + ((i * 5) % 7) * 0.28, 0.2, 0.1, (done + i * 5) % 12 < 8 ? 'Y' : 'V')),
  ...[0, 1, 2].map(i => {
    const isUp = Math.floor(done / 2) % 4 === i

    return rect(17.3 + i * 2, isUp ? 5.35 : 5.6, 1.3, 0.6, isUp ? 'W' : 'P')
  }),
]

/** A list with a magnifying glass going over it. */
const searching = (done: number): Shape[] => {
  const at = swing(Math.floor(done / 3), 4)
  const x = 16.4 + swing(done, 11) * 0.5
  const y = 4.62 + at * 0.35

  return [
    glass('#fffaf2'),
    ...Array.from({ length: 5 }, (_, i) => rect(15.9, 4.8 + i * 0.4, 4 + ((i * 7) % 4), 0.16, i === at ? 'O' : 'S')),
    // The glass: a rim, the lens and a handle.
    rect(x, y - 0.02, 1.9, 0.62, 'K'),
    rect(x + 0.3, y + 0.1, 1.3, 0.38, 'b'),
    rect(x + 0.5, y + 0.14, 0.4, 0.1, 'W'),
    rect(x + 1.8, y + 0.5, 0.5, 0.2, 'K'),
    rect(x + 2.2, y + 0.64, 0.5, 0.2, 'K'),
  ]
}

/** Squares that turn green one after another. */
const testing = (done: number): Shape[] => {
  const passed = Math.floor(done / 2) % 26

  return [
    glass('#101512'),
    ...Array.from({ length: 21 }, (_, i) =>
      rect(15.9 + (i % 7) * 1.2, 4.8 + Math.floor(i / 7) * 0.5, 0.9, 0.34, i < passed ? 'G' : i === passed ? 'Y' : '#2c3a33'),
    ),
    rect(15.9, 6.4, 8.1, 0.24, '#2c3a33'),
    rect(15.9, 6.4, 0.2 + (Math.min(21, passed) / 21) * 7.9, 0.24, passed >= 21 ? 'Y' : 'G'),
  ]
}

/** A branch that leaves its line and comes back, one commit after another. */
const branching = (done: number): Shape[] => {
  const far = Math.floor(done / 5) % 10
  const node = (n: number, x: number, y: number, ink: string) => (n <= far ? [rect(x - 0.3, y - 0.14, 0.7, 0.36, ink)] : [])

  return [
    glass('#1f2430'),
    rect(15.8, 6.2, 8.4, 0.1, 'S'),
    ...(far >= 2 ? [rect(18.1, 5.3, 0.2, 0.95, 'P'), rect(18.1, 5.3, Math.min(3.9, (far - 1) * 1.3), 0.1, 'P')] : []),
    ...(far >= 6 ? [rect(22, 5.3, 0.2, 0.95, 'P')] : []),
    ...node(0, 16.4, 6.2, 'b'),
    ...node(1, 18.1, 6.2, 'b'),
    ...node(3, 19.4, 5.3, 'P'),
    ...node(4, 20.7, 5.3, 'P'),
    ...node(7, 22, 6.2, 'Y'),
    ...node(8, 23.5, 6.2, 'G'),
  ]
}

/** Three of its friends at work, each with a bar of its own; every six seconds the next one comes. */
const delegating = (done: number): Shape[] => [
  glass('#26313d'),
  ...[0, 1, 2].flatMap(i => {
    const { color, top, eyes } = FACES[(i + 3 * Math.floor(done / 40)) % FACES.length]!
    const x = 16.1 + i * 2.9
    const y = 4.95 - (Math.floor(done / 2) % 3 === i ? 0.18 : 0)

    return [
      rect(x, y, 2, 0.7, color),
      rect(x, y, 2, 0.16, top),
      rect(x + 0.4, y + 0.24, 0.25, 0.22, eyes),
      rect(x + 1.3, y + 0.24, 0.25, 0.22, eyes),
      rect(x + 0.2, y + 0.7, 0.35, 0.2, color),
      rect(x + 1.4, y + 0.7, 0.35, 0.2, color),
      rect(x, 6.3, 2, 0.22, 'S'),
      rect(x, 6.3, 0.1 + 1.9 * (((done + i * 17) % (30 + i * 11)) / (30 + i * 11)), 0.22, 'G'),
    ]
  }),
]

/** A list whose boxes are ticked off. */
const planning = (done: number): Shape[] => {
  const ticked = Math.floor(done / 9) % 6

  return [
    glass('#fffaf2'),
    ...[0, 1, 2, 3].flatMap(i => {
      const y = 4.78 + i * 0.52

      return [
        rect(16, y, 0.8, 0.36, i < ticked ? 'G' : 'S'),
        rect(16.2, y + 0.08, 0.4, 0.2, i < ticked ? 'W' : '#fffaf2'),
        rect(17.4, y + 0.09, 4 + ((i * 5) % 3) * 0.9, 0.18, i < ticked ? '#cfc8bc' : i === ticked ? 'O' : 'S'),
      ]
    }),
  ]
}

/** Two who write to each other. */
const chatting = (done: number): Shape[] => {
  const said = Math.floor(done / 10) % 5

  return [
    glass('#20303a'),
    ...[0, 1, 2, 3].flatMap(i => {
      if (i > said) return []
      const wide = 3.4 + ((i * 7) % 3)
      const y = 4.72 + i * 0.52
      const x = i % 2 === 0 ? 15.8 : 24.2 - wide
      // The newest is still three dots at first.
      if (i === said && done % 10 < 5) {
        const from = i % 2 === 0 ? 15.8 : 22.2

        return [
          rect(from, y, 2, 0.4, i % 2 === 0 ? 'w' : 'O'),
          ...[0, 1, 2].map(n => rect(from + 0.35 + n * 0.5, y + (done % 3 === n ? 0.1 : 0.16), 0.25, 0.12, 'K')),
        ]
      }

      return [rect(x, y, wide, 0.4, i % 2 === 0 ? 'w' : 'O'), rect(x + 0.4, y + 0.13, wide - 0.8, 0.12, i % 2 === 0 ? 'S' : 'W')]
    }),
  ]
}

/** A landscape that is painted from left to right. */
const painting = (done: number): Shape[] => {
  const edge = 15.7 + Math.min(1, (done % 60) / 44) * 8.6
  const paint = (x: number, y: number, w: number, tall: number, ink: string) =>
    edge > x + 0.05 ? [rect(x, y, Math.min(w, edge - x), tall, ink)] : []

  return [
    glass('#fffaf2'),
    ...paint(15.7, 4.75, 8.6, 1.95, 'b'),
    ...paint(21.6, 4.9, 1.3, 0.55, 'Y'),
    ...paint(16.4, 5.1, 1.8, 0.2, 'W'),
    ...paint(17.6, 5.75, 3, 0.4, 'g'),
    ...paint(18.4, 5.45, 1.4, 0.35, 'g'),
    ...paint(15.7, 6.1, 8.6, 0.6, 'G'),
    ...paint(22.3, 5.8, 0.3, 0.45, 'N'),
    ...paint(21.8, 5.6, 1.3, 0.35, 'g'),
    ...(done % 60 < 44 ? [rect(edge - 0.1, 5 + swing(done, 5) * 0.25, 0.4, 0.5, 'N')] : []),
  ]
}

/** What the screen shows, a picture of its own for each thing Claude is at. */
const screen = (activity: Activity, done: number, isTyping: boolean): Shape[] => {
  const row = (i: number) => 4.78 + i * 0.35

  if (activity === 'think') return thinking(done)
  if (activity === 'search') return searching(done)
  if (activity === 'test') return testing(done)
  if (activity === 'git') return branching(done)
  if (activity === 'agent') return delegating(done)
  if (activity === 'plan') return planning(done)
  if (activity === 'chat') return chatting(done)
  if (activity === 'image') return painting(done)

  if (activity === 'read') {
    return [
      rect(15.4, 4.6, 9.2, 2.25, '#fffaf2'),
      rect(15.6, row(Math.floor(done / 5) % 6) - 0.08, 8.8, 0.34, 'Y'),
      ...Array.from({ length: 6 }, (_, i) => rect(16, row(i), 5 + ((i * 7 + Math.floor(done / 30)) % 4), 0.16, 'S')),
    ]
  }
  if (activity === 'run') {
    const share = (done % 40) / 40

    return [
      rect(15.4, 4.6, 9.2, 2.25, '#101512'),
      ...[0, 1, 2, 3].flatMap(i => [
        rect(15.8, row(i), 0.4, 0.16, 'G'),
        rect(16.6, row(i), 2 + ((i * 5 + Math.floor(done / 10)) % 6), 0.16, i % 2 === 0 ? 'G' : 'w'),
      ]),
      rect(15.8, 6.35, 8.4, 0.28, 'S'),
      rect(15.8, 6.35, 0.3 + 8.1 * share, 0.28, 'G'),
    ]
  }
  if (activity === 'web') {
    return [
      rect(15.4, 4.6, 9.2, 2.25, '#fffaf2'),
      rect(15.4, 4.6, 9.2, 0.35, 'S'),
      ...['R', 'Y', 'G'].map((ink, i) => rect(15.7 + i * 0.7, 4.69, 0.4, 0.18, ink)),
      rect(18.2, 4.68, 5.8, 0.2, '#fffaf2'),
      rect(15.9, 5.2, 3.2, 1.3, inkOf(Math.floor(done / 24))),
      ...[0, 1, 2, 3].map(i => rect(19.7, 5.2 + i * 0.36, 2.4 + ((i * 3 + Math.floor(done / 24)) % 3) * 0.8, 0.17, 'w')),
    ]
  }

  // Code: a line takes eight ticks, and the last six show.
  const line = Math.floor(done / 8)
  const first = Math.max(0, line - 5)

  return [
    rect(15.4, 4.6, 9.2, 2.25, '#1f2430'),
    ...Array.from({ length: line - first + 1 }, (_, i) => {
      const n = first + i
      const left = 15.8 + ((n * 7) % 3) * 0.8
      const length = 3 + ((n * 5) % 4)
      const drawn = n === line ? (length * (done % 8)) / 8 : length
      const head = Math.min(drawn, 1.2 + (n % 3) * 0.5)

      return [
        ...(head > 0 ? [rect(left, row(i), head, 0.17, inkOf(n))] : []),
        ...(drawn > head + 0.3 ? [rect(left + head + 0.3, row(i), drawn - head - 0.3, 0.17, inkOf(n * 3 + 1))] : []),
        ...(n === line && (isTyping || done % 2 === 0) ? [rect(left + drawn + 0.1, row(i) - 0.04, 0.3, 0.25, 'W')] : []),
      ]
    }).flat(),
  ]
}

export const MUG = ['RRRR ', 'RWWRR', 'RRRRR', 'RRRR ']

const desk = (activity: Activity, done: number, isTyping: boolean): Shape[] => [
  rect(15, 4.4, 10, 2.65, '#6b6f78'),
  ...screen(activity, done, isTyping),
  rect(15, 6.98, 10, 0.16, 'S'),
  rect(19.4, 7.1, 1.2, 0.5, 'S'),
  rect(18.2, 7.55, 3.6, 0.2, 'S'),
]

/** The table, over the figure's legs, and the keys on it. */
export const table = (key: number): Shape[] => [
  rect(14, 7.72, 25.4, 0.32, 'N'),
  rect(14.8, 8, 0.7, 0.9, 'N'),
  rect(37.9, 8, 0.7, 0.9, 'N'),
  rect(28.6, 7.42, 8.8, 0.32, 'S'),
  ...Array.from({ length: 7 }, (_, i) => rect(29 + i * 1.18, 7.47, 0.85, 0.14, i === key ? 'Y' : 'W')),
]

/** The same on the figure's other side. */
const mirrored = (one: Shape): Shape => ({ ...one, x: 66 - one.x - one.w })
/** The screen moves over as it is, so that its lines still run from the left. */
const moved = (one: Shape): Shape => ({ ...one, x: one.x + 26 })

/** Whether the desk goes to its right: on the bar's left half, where there is room for it. */
export const isDeskRight = (place: number, width: number) => place < -Math.min((width - 13.5) / 2, width - 26.5)

/** The figure with its desk to its left, or that turned round. */
export const onSide = (view: View, isRight: boolean): View =>
  isRight ? { ...view, look: -view.look, left: view.right, right: view.left, behind: view.behind.map(moved), front: view.front.map(mirrored) } : view

/** The figure at its desk, `at` ticks into the work and `done` into this screen, which is to its left or right. */
export const working = (at: number, activity: Activity, isRight = false, done = at): View => onSide(typing(at, activity, done), isRight)

/** It types on and on. */
const typing = (at: number, activity: Activity, done: number): View => {
  // It stops for a moment now and then, as people do between two thoughts.
  const isTyping = at % 26 < 21
  const key = isTyping ? (at * 5) % 7 : -1
  const hand = (x: number, isDown: boolean) => rect(x, isDown ? 7.32 : 7.06, 1.3, 0.36, HAND)
  const roam = isTyping ? ((at * 3) % 4) * 0.5 : 0

  return {
    ...STILL,
    eyes: at % 28 === 20 ? 'closed' : 'open',
    look: isTyping ? (at % 40 < 30 ? -0.5 : 0) : 0.4,
    dy: isTyping && at % 2 === 0 ? 0.06 : 0,
    left: -0.3,
    right: -0.3,
    behind: desk(activity, done, isTyping),
    front: [
      ...table(key),
      ...sprite(MUG, 25.8, 7.72),
      hand(29.4 + roam, !isTyping || at % 2 === 0),
      hand(34.2 + roam, !isTyping || at % 2 === 1),
    ],
    hand: isTyping ? (at % 2 === 0 ? 'left' : 'right') : 'none',
  }
}
