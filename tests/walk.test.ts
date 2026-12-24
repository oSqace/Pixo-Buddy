import { expect, test } from 'claude-code/testing'

import { napping, nextPlan, placeAt, restAt, TRICK_COUNT, trickAt, viewOfPlan } from '../hooks/idle'
import type { Plan } from '../hooks/idle'
import { HEIGHT } from '../hooks/pixels'
import { activityOf } from '../hooks/register'
import { shapesOf, tween } from '../hooks/scene'
import type { View } from '../hooks/scene'
import { isDeskRight, working } from '../hooks/work'

/** Numbers that look random and are the same on each run. */
const dice = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647

  return seed / 2147483647
}

const isInside = (view: View, width: number) =>
  shapesOf(view, width).every(
    one => one.x >= 0 && one.y >= 0 && one.x + one.w <= width + 0.001 && one.y + one.h <= HEIGHT + 0.001,
  )
/** None of the figure is cut off: all its parts are drawn at full size. */
const bodyOf = (view: View, width: number) =>
  shapesOf(view, width).find(one => Math.abs(one.w - 7) < 0.001 && one.h > 2)

test('it walks the whole bar, never past its ends, without a jump, and naps now and then', { timeoutMs: 30000 }, () => {
  for (const width of [40, 90, 160]) {
    const far = width - 13.5
    const random = dice(width)
    const kinds: Record<Plan['kind'], number> = { rest: 0, walk: 0, nap: 0, trick: 0 }
    let plan = restAt(0, 0)
    let place = 0
    let left = 0
    let right = -far
    for (let tick = 0; tick < 20_000; tick += 1) {
      if (tick - plan.since >= plan.ticks) {
        plan = nextPlan(plan, tick, far, false, random)
        kinds[plan.kind] += 1
      }
      const now = placeAt(plan, tick)
      expect(Math.abs(now - place) < 1.01).toBe(true)
      place = now
      left = Math.min(left, now)
      right = Math.max(right, now)
      const view = tween(viewOfPlan(plan, tick), viewOfPlan(plan, tick + 1), 0.5)
      if (!isInside(view, width) || (plan.kind !== 'trick' && bodyOf(view, width) === undefined)) throw new Error(`cut off at ${tick}`)
    }
    expect(left).toBe(-far)
    expect(right).toBe(0)
    expect(kinds.nap > 5 && kinds.nap < kinds.walk && kinds.trick > 5).toBe(true)
  }
})

test('each trick starts and ends standing still, and glides from picture to picture', () => {
  for (let trick = 0; trick < TRICK_COUNT; trick += 1) {
    const plan = trickAt(-20, 0, trick)
    const at = (tick: number) => shapesOf(viewOfPlan(plan, tick), 90)
    const ends = [at(0), at(plan.ticks)].map(all => [Math.min(...all.map(one => one.x)), Math.min(...all.map(one => one.y))])
    const still = shapesOf(viewOfPlan(restAt(-20, 0), 0), 90)
    for (const [x, y] of ends) expect(Math.abs(x! - Math.min(...still.map(one => one.x))) < 0.05 && Math.abs(y! - Math.min(...still.map(one => one.y))) < 0.05).toBe(true)
    let moved = 0
    // As it is drawn: some nine pictures a tick.
    for (let tick = 0.5; tick < plan.ticks - 0.5; tick += 0.11) {
      const [a, b] = [at(tick), at(tick + 0.11)]
      // Its eyes may shut at once, all else may not jump.
      const jump = Math.max(...b.map((one, i) => (a.length !== b.length || one.color === '#2b1d17' || one.color === '#ffffff' ? 0 : Math.max(Math.abs(one.x - a[i]!.x), Math.abs(one.y - a[i]!.y)))))
      if (!(jump < 0.4)) throw new Error(`trick ${trick} jumps by ${jump} at ${tick}`)
      moved += jump
    }
    expect(moved > 0.3).toBe(true)
  }
})

test('a nap sends bubbles up', () => {
  const heights = (age: number) => napping(age, 0).behind.map(one => one.y)
  expect(heights(5)).toHaveLength(4)
  expect(heights(30)).toHaveLength(12)
  expect((heights(20)[0] ?? 0) < (heights(5)[0] ?? 0)).toBe(true)
  for (let age = 0; age < 200; age += 1) expect(isInside(napping(age, 0), 40)).toBe(true)
})

test('the desk stays inside too', () => {
  for (let age = 0; age < 300; age += 1) {
    for (const activity of SCREENS) {
      const view = working(age, activity)
      expect(isInside(view, 40)).toBe(true)
      // What a screen shows stays on it.
      const shown = view.behind.slice(1, -3)
      expect(shown.every(one => one.x >= 15.35 && one.x + one.w <= 24.75 && one.y >= 4.55 && one.y + one.h <= 6.95)).toBe(true)
    }
  }
  // Wherever it stands nothing of the desk is cut off: every shape keeps its width.
  for (const width of [40, 41, 60, 100]) {
    for (let place = 0; place >= -(width - 13.5); place -= 0.5) {
      const view = { ...working(30, 'code', isDeskRight(place, width)), place }
      const wide = (columns: number, at: number) => shapesOf({ ...view, place: at }, columns).reduce((sum, one) => sum + one.w, 0)
      expect(Math.abs(wide(width, place) - wide(400, -150)) < 0.01).toBe(true)
    }
  }
})

const SCREENS = ['think', 'code', 'read', 'search', 'run', 'test', 'git', 'web', 'agent', 'plan', 'chat', 'image'] as const

test('every kind of work has a screen of its own, and each of them moves', () => {
  const at = (activity: (typeof SCREENS)[number], age: number) => JSON.stringify(working(age, activity).behind)
  expect(new Set(SCREENS.map(one => at(one, 30))).size).toBe(SCREENS.length)
  for (const one of SCREENS) {
    expect(new Set(Array.from({ length: 60 }, (_, i) => at(one, i))).size > 2).toBe(true)
  }
})

test('a tool is told by its name, a command by what it runs', () => {
  const told: [string, string | undefined, string][] = [
    ['Edit', undefined, 'code'],
    ['Write', undefined, 'code'],
    ['Read', undefined, 'read'],
    ['Grep', undefined, 'search'],
    ['Glob', undefined, 'search'],
    ['ToolSearch', undefined, 'search'],
    ['WebSearch', undefined, 'web'],
    ['mcp__Claude_Browser__computer', undefined, 'web'],
    ['Bash', 'ls -la', 'run'],
    ['Bash', 'cd app && git status', 'git'],
    ['PowerShell', 'npm test', 'test'],
    ['Agent', undefined, 'agent'],
    ['TaskUpdate', undefined, 'plan'],
    ['mcp__ccd_turn__update_plan', undefined, 'plan'],
    ['AskUserQuestion', undefined, 'chat'],
    ['mcp__visualize__show_widget', undefined, 'image'],
  ]
  for (const [tool, command, activity] of told) expect([tool, activityOf(tool, command)]).toEqual([tool, activity])
})

test('a walk starts and ends slowly, and its legs take turns', () => {
  const plan: Plan = { kind: 'walk', since: 0, ticks: 60, from: 0, to: -50 }
  const steps = Array.from({ length: 60 }, (_, i) => placeAt(plan, i) - placeAt(plan, i + 1))
  expect(steps.every(one => one > 0 && one < 0.95)).toBe(true)
  expect(steps[0]! < 0.2 && steps[59]! < 0.2 && steps[30]! > 0.85).toBe(true)
  expect([placeAt(plan, 0), placeAt(plan, 60)]).toEqual([0, -50])
  expect([viewOfPlan(plan, 0), viewOfPlan(plan, 10), viewOfPlan(plan, 11), viewOfPlan(plan, 60)].map(one => Math.sign(one.kick))).toEqual([0, -1, 1, 0])
})
