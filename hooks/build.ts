import { rect, sprite } from './pixels'
import type { Shape } from './pixels'
import { dust, STILL } from './scene'
import type { View } from './scene'
import { faded, twinkle } from './sparkle'
import { MUG, onSide, table } from './work'

/** Work of less than so many ticks needs no desk: a second. */
export const WAITING = 7
/** By then its desk stands: that takes two and a half seconds more. */
export const BUILT = 24

/** How high a thing still is that falls into its place and bounces once, `share` 0 to 1 of that. */
const fall = (share: number) => (share < 0.6 ? 1 - (share / 0.6) ** 2 : 0.09 * Math.sin((Math.PI * (share - 0.6)) / 0.4))

/** A thing on its way down from `high` cells above, from tick `since` on for `ticks`. */
const dropped = (all: Shape[], age: number, since: number, ticks: number, high: number): Shape[] => {
  const share = Math.min(1, (age - since) / ticks)
  if (share <= 0) return []
  const up = fall(share) * high

  return all.map(one => ({ ...one, y: one.y - up, color: share < 0.3 ? faded(one.color, share / 0.3) : one.color }))
}

/** The dust it raises where it lands; that is after 0.6 of its fall. */
const puff = (x: number, y: number, age: number, since: number, power: number): Shape[] => {
  const share = (age - since) / 5

  return share <= 0 || share >= 1 ? [] : dust(x, y, power, share, since)
}

const SWING = 2

/** It puts up its desk, `at` ticks into the work: a second it only looks, then all of it comes piece by piece. */
export const building = (at: number, isRight: boolean): View => {
  const age = at - WAITING
  if (age <= 0) return onSide({ ...STILL, look: -0.6 * Math.min(1, Math.max(0, at - 2) / 2), eyes: at > 2 && at < 5 ? 'wide' : 'open' }, isRight)

  const isHammering = age > 2.6 && age < 11
  const beat = ((age - 2.6) % SWING) / SWING
  const isDown = isHammering && beat > 0.6
  // The screen flashes up as a line, and that opens.
  const on = Math.min(1, Math.max(0, (age - 14) / 2.4))
  const wide = 9.2 * Math.min(1, on * 2.5)
  const tall = 0.14 + 2.11 * Math.max(0, on * 1.7 - 0.7)
  const hop = Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, (age - 14.4) / 2.2))))
  const boards = table(-1)

  return onSide(
    {
      ...STILL,
      look: -0.6,
      eyes: isDown ? 'closed' : hop > 0.1 ? 'wide' : 'open',
      left: isHammering ? (isDown ? 0.5 : 0.9) : hop,
      right: hop,
      dy: hop * 0.45 + (isHammering && !isDown ? 0.06 : 0),
      behind: [
        ...dropped(
          [rect(15, 4.4, 10, 2.65, '#6b6f78'), rect(15.4, 4.6, 9.2, 2.25, '#14161b'), rect(15, 6.98, 10, 0.16, 'S'), rect(19.4, 7.1, 1.2, 0.5, 'S'), rect(18.2, 7.55, 3.6, 0.2, 'S')],
          age,
          3,
          3.5,
          5,
        ),
        ...(on > 0 ? [rect(20 - wide / 2, 5.725 - tall / 2, wide, tall, '#d3e6f5')] : []),
      ],
      front: [
        ...puff(26.7, 8.9, age, 2.1, 0.7),
        // The table first, then what stands on it.
        ...dropped(boards.slice(0, 3), age, 0, 3.5, 5),
        ...puff(20, 7.72, age, 5.1, 0.35),
        ...dropped(boards.slice(3), age, 7, 3, 4),
        ...dropped(sprite(MUG, 25.8, 7.72), age, 11, 3, 4),
        ...(!isHammering
          ? []
          : isDown
            ? [rect(25.6, 7.0, 2.6, 0.2, 'N'), rect(24.9, 6.75, 0.9, 0.85, 'S'), ...twinkle(25, 7.5, 1.6 * (1 - beat) + 0.5, faded('#ffe680', 2.5 * (1 - beat)))]
            : [rect(27.5, 4.75, 0.4, 1.5, 'N'), rect(26.7, 4.4, 2, 0.5, 'S')]),
      ],
    },
    isRight,
  )
}
