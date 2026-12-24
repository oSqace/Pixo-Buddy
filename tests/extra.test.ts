import { expect, test } from 'claude-code/testing'

import { DREAMING, DREAMS, dream, dreamAt } from '../hooks/dreams'
import { SCENES } from '../hooks/dreamy'
import { alarm, campfire, mouse, combo, HUNGRY, moon, packing, parachute, pizza, runningMouse, snow } from '../hooks/extra'
import { shapesOf, STILL } from '../hooks/scene'

test('all of the extras are sound at any moment, and not too many', () => {
  for (let at = 0; at <= 300; at += 0.7) {
    const pictures = {
      packing: packing(60, 13.9, at * 2, at % 2 > 1, Math.min(1, at / 300)),
      mouse: mouse(at),
      runningMouse: runningMouse(50, 13.9, at % 2 > 1 ? 1 : -1, Math.min(60, at / 5), 60),
      pizza: pizza(HUNGRY + at / 4),
      parachute: parachute(60, 6, Math.min(1, at / 9), at),
      combo: combo(60, 7, 2 + Math.floor(at / 3), at % 40, 40),
      snow: snow(143, 14, at * 9),
      campfire: campfire(60, 13.9, 1, at, Math.min(1, at / 8)),
      dream: dream(60, 13.9, -1, at, 300 - at),
      moon: moon(60, 13.9, 1, at, 300 - at),
      alarm: alarm(60, 13.9, -1, at % 56, 56),
    }
    for (const [name, all] of Object.entries(pictures)) {
      const wrong = all.find(one => ![one.x, one.y, one.w, one.h].every(Number.isFinite) || one.w < 0 || one.h < 0 || !/^#([0-9a-f]{6}|[0-9a-f]{8})$/.test(one.color))
      if (wrong !== undefined) throw new Error(`${name} at ${at}: ${JSON.stringify(wrong)}`)
      if (all.length > 130) throw new Error(`${name} at ${at}: ${all.length} shapes`)
    }
  }
})

test('it dreams of one thing after the other, and every nap begins with another', () => {
  expect(DREAMS).toHaveLength(11)
  for (const rows of DREAMS) expect(rows.length <= 9 && rows.every(row => row.length === 11)).toBe(true)
  const inOne = Array.from({ length: 11 }, (_, i) => dreamAt(20 + i * DREAMING, 7))
  expect(new Set(inOne).size).toBe(11)
  expect(new Set(Array.from({ length: 11 }, (_, i) => dreamAt(20, 400 + i))).size).toBe(11)
  // Nothing before it sleeps, nor once it is up; it grows out of its head, and goes back into it.
  expect(dream(60, 13.9, -1, 10, 100, 3)).toHaveLength(0)
  expect(dream(60, 13.9, -1, 100, 0, 3)).toHaveLength(0)
  expect(SCENES).toHaveLength(11)
  let most = 0
  for (const way of [-1, 1]) {
    for (let age = 0; age < 560; age += 0.7) {
      const all = dream(60, 13.9, way, age, 560 - age)
      most = Math.max(most, all.length)
      for (const one of all) {
        // Beside its head and over its feet, whole, and in a color.
        const isWell = [one.x, one.y, one.w, one.h].every(Number.isFinite) && one.w > 0 && one.h > 0 && /^#([0-9a-f]{6}|[0-9a-f]{8})$/.test(one.color)
        if (!isWell || one.y + one.h > 11 || (way < 0 ? one.x + one.w > 59 : one.x < 61)) throw new Error(`at ${age}: ${JSON.stringify(one)}`)
      }
    }
  }
  if (most > 90) throw new Error(`a dream takes ${most} parts`)
})

test('no pizza at first, and a hat only in December or in bed', () => {
  expect(pizza(100)).toHaveLength(0)
  expect(pizza(HUNGRY + 20).length > 0).toBe(true)
  const plain = shapesOf(STILL, 60, 14).length
  expect(shapesOf({ ...STILL, isWinter: false }, 60, 14)).toHaveLength(plain)
  expect(shapesOf({ ...STILL, isWinter: true }, 60, 14)).toHaveLength(plain + 5)
  expect(shapesOf({ ...STILL, cap: 1 }, 60, 14)).toHaveLength(plain + 6)
})
