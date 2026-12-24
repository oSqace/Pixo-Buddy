import { expect, test } from 'claude-code/testing'

import { drift, grab, launch, slip } from '../hooks/air'

const ROOM = { far: 86.5, gutter: 21.5, high: 16.8 }

/** Throws it at a level, and gives how high it gets once it has touched the ground. */
const flight = (bounce: number, x: number, rise: number) => {
  const room = { ...ROOM, bounce }
  const air = grab(-40, 12, 0, 0)
  air.speed = { x, up: rise }
  air.isHeld = false
  launch(air, bounce)
  let steps = 0
  let hasLanded = false
  let top = 0
  while (drift(air, room) && steps < 3000) {
    steps += 1
    if (air.up === 0) hasLanded = true
    if (hasLanded) top = Math.max(top, air.up)
    if (air.place < -109.5 || air.place > 23.5 || air.up > 16.8) throw new Error(`outside at ${air.place} ${air.up}`)
  }
  expect(steps < 1800).toBe(true)
  expect(air.up === 0 && air.place >= -86.5 && air.place <= 0).toBe(true)

  return top
}

test('at 100 a throw races from side to side and right up to the top', () => {
  const room = { ...ROOM, bounce: 100 }
  const air = grab(-40, 5, 0, 0)
  air.speed = { x: 1, up: 0.8 }
  air.isHeld = false
  launch(air, 100)
  const seen = { left: 0, right: 0, top: 0 }
  // The first five seconds.
  for (let i = 0; i < 200; i += 1) {
    const before = air.place
    drift(air, room)
    if (air.place === 23.5 && before < 23.5) seen.right += 1
    if (air.place === -109.5 && before > -109.5) seen.left += 1
    seen.top = Math.max(seen.top, air.up)
  }
  expect(seen.left + seen.right >= 3).toBe(true)
  expect(seen.top).toBe(16.8)
})

test('the higher the level, the more it bounces, and at each level it lands on the bar', () => {
  const tops = [1, 10, 20, 30, 40, 50, 60, 70, 80, 90].map(one => flight(one, 0, 0))
  expect(tops.every((one, i) => i === 0 || one >= tops[i - 1]!)).toBe(true)
  expect(tops[0]! < 0.5 && tops[5]! > 0.8 && tops[9]! > tops[5]! * 3).toBe(true)
  for (const one of [1, 50, 51, 75, 100]) for (const x of [-3, 0.7, 3]) for (const rise of [-1.5, 1.5]) flight(one, x, rise)
})

test('slipped away, it comes home at each level', () => {
  for (const bounce of [1, 50, 75, 100]) {
    for (const up of [0.8, 15]) {
      const air = grab(-80, up, 0, 0)
      slip(air, -20, bounce)
      launch(air, bounce)
      let steps = 0
      while (drift(air, { ...ROOM, bounce }) && steps < 3000) steps += 1
      expect(steps < 2400).toBe(true)
      expect(Math.abs(air.place + 20) < 12).toBe(true)
    }
  }
})
