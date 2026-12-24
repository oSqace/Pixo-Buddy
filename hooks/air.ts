import { STILL } from './scene'
import type { Side, View } from './scene'

/** Milliseconds between two steps of a flight; every speed here is in cells a step. */
export const STEP_MS = 25

/** What of it is jelly. */
export type Jelly = {
  /** How far its feet swing aside from its head. */
  swing: number
  swingSpeed: number
  /** Its belly springs aside faster than its feet, and it is pulled long or pushed short. */
  belly: number
  bellySpeed: number
  stretch: number
  stretchSpeed: number
  /** How fast it went aside and up a step ago. */
  lastSpeed: number
  lastRise: number
}

/** The figure off the ground: in your hand, or flying out of it. */
export type Air = Jelly & {
  isHeld: boolean
  /** It hops by itself, to show how it bounces: then it stays in its rows, and the backdrop knows nothing of it. */
  isShow?: boolean
  /** What to add to the pointer's column and row to get its place and height. */
  grip: { x: number; y: number }
  place: number
  up: number
  /** Where it was a step ago, for how fast it is moved. */
  last: { place: number; up: number }
  /** How far the hand is beyond each side. */
  push: [Side, number][]
  /** Its speed to the right and upwards; what your hand gives it is what it flies on with. */
  speed: { x: number; up: number }
  /** How flat it is pressed, 0 to 1, and against what. */
  flat: number
  side: Side
  age: number
  /** Steps since the hand last moved it. */
  idle: number
}

/** Where it may be: the bar reaches from `-far` to 0, the pane a `gutter` further on both sides and `high` up.
 * Its left arm touches the pane `edge` further out. */
export type Room = { far: number; gutter: number; high: number; edge?: number; bounce?: number }

/** How much it bounces, 1 to 100, at each of the ten levels: from the fifth on, each flies half as long again as the last. */
const LEVELS = [5, 20, 32, 42, 50, 65, 76, 85, 93, 100]
export const bounceOf = (level: number) => LEVELS[level - 1] ?? 50

/** How it flies by how much it is to bounce, 1 to 100: at 50 as usual, above that ever wilder. */
const flightOf = (bounce = 50) => {
  const more = Math.max(0, (bounce - 50) / 50)
  const wild = more * more
  const kept = (usual: number, most: number) => (bounce <= 50 ? (usual * bounce) / 50 : usual + (most - usual) * more)

  return {
    wild,
    // How much of its speed a knock leaves.
    side: kept(0.6, 0.97),
    ceiling: kept(0.3, 0.9),
    floor: kept(0.45, 0.9),
    // How much of its speed aside a bounce and a step in the air leave, and how fast it may fall.
    grip: 0.8 + 0.17 * wild,
    air: 0.995 + 0.004 * wild,
    fall: Math.min(MOST.up, FALL + 3 * wild),
  }
}

/** Never faster than this, or one would lose sight of it. */
const MOST = { x: 4, up: 2.2 }
/** Let go, it flies on faster than the hand was, the wilder the more: `most` is what it gains at best. */
const boost = (speed: number, most: number, fastest: number) => between(-fastest, fastest, speed + (most * speed) / (Math.abs(speed) + 0.5))
/** What a hand must give it to fly on at this speed. */
const unboost = (speed: number, most: number) => {
  const half = (0.5 + most - Math.abs(speed)) / 2

  return Math.sign(speed) * (Math.sqrt(half * half + 0.5 * Math.abs(speed)) - half)
}
const BOOST = { x: 7, up: 3 }

const DANGLE = 0.8 // the least it is lifted, so that its legs are free
const GRAVITY = 0.05
// The air brakes it the more the faster it falls: by its own weight never quite to this, so that there is time to catch it.
const FALL = 0.85
const FASTEST = { x: 3, up: 1.5 }
// Its arms touch the pane's edges this much further out than the gutters.
const EDGE = { left: 1.5, right: 2 }
/** How much being picked up pulls at it. */
const PLUCK = 0.1
const between = (low: number, high: number, value: number) => Math.min(high, Math.max(low, value))

export const FIRM: Jelly = { swing: 0, swingSpeed: 0, belly: 0, bellySpeed: 0, stretch: 0, stretchSpeed: 0, lastSpeed: 0, lastRise: 0 }

/** Springs do not stop at the end of their way, but knock back from it. */
const spring = (at: number, speed: number, low: number, high: number): [number, number] => {
  const next = at + speed

  return next > high || next < low ? [between(low, high, next), speed * -0.3] : [next, speed]
}

/** One step of the jelly as it goes `x` aside and `rise` up. The more `calm`, the sooner it stands still. */
const jiggle = (jelly: Jelly, x: number, rise: number, isHeld: boolean, calm: number) => {
  jelly.swingSpeed += -jelly.swing * 0.05 - jelly.swingSpeed * calm - x * 0.14
  ;[jelly.swing, jelly.swingSpeed] = spring(jelly.swing, jelly.swingSpeed, -3.6, 3.6)
  jelly.bellySpeed += -jelly.belly * 0.16 - jelly.bellySpeed * calm - (x - jelly.lastSpeed) * 0.42
  ;[jelly.belly, jelly.bellySpeed] = spring(jelly.belly, jelly.bellySpeed, -2, 2)
  // Hanging from the hand, it is pulled long upwards and pushed short downwards; in flight it gets long by its speed.
  const pulled = isHeld ? rise * 0.05 + (rise - jelly.lastRise) * 0.12 : Math.abs(rise) * 0.04
  jelly.stretchSpeed += -jelly.stretch * 0.12 - jelly.stretchSpeed * calm + pulled
  ;[jelly.stretch, jelly.stretchSpeed] = spring(jelly.stretch, jelly.stretchSpeed, -0.45, 0.6)
  jelly.lastSpeed = x
  jelly.lastRise = rise
}

/** Ends what is too small to see. */
const rest = (jelly: Jelly) => {
  const { swing, swingSpeed, belly, bellySpeed, stretch, stretchSpeed } = jelly
  if ([swing, swingSpeed, belly, bellySpeed, stretch * 3, stretchSpeed * 3].every(one => Math.abs(one) < 0.04)) {
    Object.assign(jelly, FIRM)
  }
}

/** One step on the ground: it goes on jiggling for a moment, and then stands quite still. */
export const settle = (jelly: Jelly) => {
  jiggle(jelly, 0, 0, false, 0.12)
  rest(jelly)
}

/** 1 while it is moved or flies; held still for half a second it calms down, to 0 after a second. */
const livelyOf = ({ idle }: Air) => 1 - between(0, 1, (idle - 20) / 20)

/** How the jelly looks, on its feet at `planted` 1. */
export const softOf = ({ swing, belly, bellySpeed, stretch, stretchSpeed }: Jelly, planted: number) => ({
  sway: swing,
  belly,
  stretch,
  ripple: between(-1, 1, bellySpeed * 1.5),
  bob: between(-0.25, 0.3, stretchSpeed * -1.5),
  planted,
})

export const grab = (place: number, up: number, x: number, y: number): Air => ({
  isHeld: true,
  grip: { x: place - x, y: up + y },
  place,
  up: Math.max(DANGLE, up),
  last: { place, up: Math.max(DANGLE, up) },
  push: [],
  speed: { x: 0, up: 0 },
  ...FIRM,
  // Plucked off the ground.
  stretchSpeed: PLUCK,
  flat: 0,
  side: 'floor',
  age: 0,
  idle: 0,
})

/** How far aside and up from its middle a press still catches it in flight: more the faster it is, as you see it late. */
export const catchOf = ({ speed }: Air) => ({ x: 8 + 3 * Math.min(3, Math.abs(speed.x)), y: 3 + 3 * Math.min(1.5, Math.abs(speed.up)) })

/** Caught in flight, the pointer at `place` and `up` as its middle would be: it is pulled into the hand. */
export const caught = (air: Air, place: number, up: number) => ({
  place: between(place - 4, place + 4, air.place),
  up: between(Math.max(0, up - 1.2), Math.max(0, up + 1.2), air.up),
})

/** Its speed upwards a step later. */
const fallen = (up: number, fall: number) => up - GRAVITY * (1 - (Math.min(0, up) / fall) ** 2)

/** What is left of a value from -16 to 16 once the backdrop has it: 10 bits. */
const kept10 = (value: number) => (Math.round(((between(-16, 16, value) + 16) / 32) * 1023) / 1023) * 32 - 16

/** Where it is let go, for the backdrop: from its left wall at -16 to its right one at 16, and up to 96 rows up at 16. */
export const spotOf = ({ place, up }: Air, { far, gutter, edge = EDGE.left }: Room) => {
  const left = -far - gutter - edge

  return { x: ((place - left) / (gutter + EDGE.right - left)) * 32 - 16, y: up / 3 - 16 }
}

/** Let go: from right here it flies on. Its speed is still that of the hand. With `room` it is where the backdrop hears that it is. */
export const release = (air: Air, room?: Room) => {
  air.isHeld = false
  if (room !== undefined) {
    const left = -room.far - room.gutter - (room.edge ?? EDGE.left)
    const { x, y } = spotOf(air, room)
    air.place = left + ((kept10(x) + 16) / 32) * (room.gutter + EDGE.right - left)
    air.up = Math.min(room.high, (kept10(y) + 16) * 3)
  }
  air.last = { place: air.place, up: air.up }
}

/** A speed as the backdrop hears it: five times it, in 10 bits from -16 to 16. A boost would make much of what is lost. */
const heard = (speed: number) => {
  const told = kept10(speed * 5)

  // Those 10 bits know no 0, only a little to each side of it.
  return Math.abs(told) < 0.03 ? 0 : told / 5
}

/** Once the backdrop has been told the speed of the hand: off it goes. */
export const launch = ({ speed }: Air, bounce?: number) => {
  const { wild } = flightOf(bounce)
  speed.x = boost(heard(speed.x), BOOST.x * wild, MOST.x)
  speed.up = boost(heard(speed.up), BOOST.up * wild, MOST.up)
}

/** Off by itself, to show how it bounces: a hop, and where it is wild a race along the bar. */
export const hop = (place: number, up: number, far: number, bounce: number): Air => {
  const { wild } = flightOf(bounce)
  const aside = wild === 0 ? 0 : place < -far / 2 ? 0.3 : -0.3

  return {
    ...grab(place, up, 0, 0),
    isHeld: false,
    isShow: true,
    up,
    last: { place, up },
    speed: { x: boost(aside, BOOST.x * wild, MOST.x), up: boost(0.2 + bounce / 100, BOOST.up * wild, MOST.up) },
  }
}

/** Slipped out of the hand, as that left the window: it flies back to where on the bar it was taken from, once launched. */
export const slip = (air: Air, home: number, bounce?: number) => {
  release(air)
  const way = home - air.place
  // The lower it is and the further it has to go, the higher it hops.
  air.speed.up = air.up < 8 ? between(0.4, 1, Math.abs(way) / 60) : 0
  let { up } = air.speed
  const { wild, floor, grip, air: thin, fall } = flightOf(bounce)
  // How far it gets with a speed of 1, all its bounces included.
  let far = 0
  let speed = 1
  let height = air.up
  for (let steps = 0; steps < 3000 && speed > 0.05; steps += 1) {
    up = fallen(up, fall)
    speed *= thin
    height += up
    far += speed
    if (height <= 0) {
      height = 0
      speed *= up < -0.25 ? grip : 0.8
      up = up < -0.25 ? -up * floor : 0
    }
  }
  air.speed.x = unboost(between(-1.6, 1.6, way / far), BOOST.x * wild)
  air.speed.up = unboost(air.speed.up, BOOST.up * wild)
}

/** Presses it against a side, unless it is pressed harder already. */
const squash = (air: Air, side: Side, flat: number) => {
  if (flat <= air.flat) return
  air.flat = Math.min(1, flat)
  air.side = side
}

/** How flat a knock at this speed makes it. */
const knock = (speed: number) => Math.abs(speed) * 0.8

/** How much of a knock goes into its jelly. */
const SPLASH = 0.25

/** Takes it along with the pointer, as far as the pane goes; pushed on, it is pressed flat there. */
export const drag = (air: Air, x: number, y: number, { far, gutter, high, edge = EDGE.left }: Room) => {
  const place = air.grip.x + x
  const up = air.grip.y - y
  const left = -far - gutter - edge
  const right = gutter + EDGE.right
  air.place = between(left, right, place)
  air.up = up > -DANGLE ? between(DANGLE, high, up) : Math.max(0, up + 2 * DANGLE)
  air.push = [
    ['right', place - right],
    ['left', left - place],
    ['ceiling', up - high],
    ['floor', -up - 2 * DANGLE],
  ]
}

/** On the ground: it bounces, or slides until it stands. Beside the bar it hops back onto it. */
const touch = (air: Air, far: number, bounce?: number): boolean => {
  const { speed } = air
  const { wild, floor, grip } = flightOf(bounce)
  air.up = 0
  if (speed.up < -0.15) {
    squash(air, 'floor', knock(speed.up) * 1.5)
    air.stretchSpeed -= knock(speed.up) * SPLASH
  }
  const aside = air.place > 0 ? air.place : Math.min(0, air.place + far)
  const isWild = wild > 0 && -speed.up * floor > 0.8
  if (aside !== 0 && !isWild) {
    // Up and down again takes 22 steps; a little more than the way, so that it lands on it.
    speed.up = 11 * GRAVITY
    speed.x = between(-FASTEST.x, FASTEST.x, -(aside + Math.sign(aside) * 2) / 20)

    return true
  }
  if (speed.up < -0.25) {
    speed.x *= grip
    speed.up *= -floor

    return true
  }
  speed.x *= 0.8
  speed.up = 0

  return Math.abs(speed.x) > 0.08
}

/** One step of the flight: gravity pulls, and the pane's edges throw it back. False when it stands. */
const fly = (air: Air, { far, gutter, high, edge = EDGE.left, bounce }: Room): boolean => {
  const { speed } = air
  const flight = flightOf(bounce)
  speed.up = fallen(speed.up, flight.fall)
  speed.x *= flight.air
  air.place += speed.x
  air.up += speed.up
  const left = -far - gutter - edge
  const right = gutter + EDGE.right
  if (air.place > right || air.place < left) {
    squash(air, air.place > right ? 'right' : 'left', knock(speed.x))
    air.place = between(left, right, air.place)
    speed.x *= -flight.side
  }
  if (air.up > high) {
    air.up = high
    squash(air, 'ceiling', knock(speed.up))
    air.stretchSpeed -= knock(speed.up) * SPLASH
    speed.up *= -flight.ceiling
  }

  return air.up > 0 || touch(air, far, bounce)
}

/** One step on, in your hand or in flight, swinging against the way it moves. False when it stands. */
export const drift = (air: Air, room: Room): boolean => {
  const { last, speed } = air
  air.age += 1
  air.flat *= 0.84
  if (air.isHeld) {
    for (const [side, far] of air.push) squash(air, side, far * 0.12)
    // The last few steps count, so a hand that stops before it lets go throws nothing.
    speed.x = between(-FASTEST.x, FASTEST.x, speed.x * 0.6 + (air.place - last.place) * 0.4)
    speed.up = between(-FASTEST.up, FASTEST.up, speed.up * 0.6 + (air.up - last.up) * 0.4)
  }
  const isFlying = air.isHeld || fly(air, room)
  const x = between(-2.5, 2.5, air.place - last.place)
  const rise = between(-1.5, 1.5, air.up - last.up)
  air.idle = air.isHeld && Math.abs(x) + Math.abs(rise) < 0.15 ? air.idle + 1 : 0
  const lively = livelyOf(air)
  jiggle(air, x, rise, air.isHeld, 0.13 - 0.1 * lively)
  if (lively === 0) rest(air)

  air.last = { place: air.place, up: air.up }

  return isFlying
}

/** It wobbles like jelly, kicks its legs, throws up its arms as it falls, and its eyes lag behind. */
export const wobbling = (air: Air): View => {
  const { place, up, swing, belly, stretch, flat, side, age } = air
  // Near the ground its feet hold on to it.
  const planted = between(0, 1, 1 - up / 2)
  const lively = livelyOf(air)
  const wave = Math.sin(age * 0.375) * 0.5 * lively

  return {
    ...STILL,
    ...softOf(air, planted),
    look: between(-0.9, 0.9, belly * 0.5),
    place,
    up,
    flat,
    side,
    eyes: 'wide',
    sway: swing + Math.sin(age * 0.3) * 0.7 * lively * (1 - planted),
    kick: Math.sin(age * 0.45) * lively,
    // Its arms flap with it.
    left: between(-0.6, 1.1, 0.5 + wave - stretch * 1.5 + swing * 0.2),
    right: between(-0.6, 1.1, 0.5 - wave - stretch * 1.5 - swing * 0.2),
  }
}
