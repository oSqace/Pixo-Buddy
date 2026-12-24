// The figure above the rows a float may take, drawn on the backdrop of the desktop app.
// It moves as ./air.ts does, step for step: a shader can import nothing, so the two must be kept alike.
import { abs, buffer, clamp, composer, dt, exp, first, floor, max, min, mix, mod, PI, picture, pointers, pow, shader, sign, sin, size, values, vec2, vec4 } from 'claude-code/shader'
import type { Buffer } from 'claude-code/shader'

// A character cell of the desktop app, in its pixels, and the gap from the message box to the figure's own cell.
const COLUMN = 7.8
const ROW = 16
const GAP = 10
// A window of more pixels than this is reckoned here as one of just so many points, each of them larger than a
// pixel. How much larger tells the message box: it is this wide wherever it has the room.
const MOST = 1428840
const CARD = 768

const STEP = 0.025
const GRAVITY = 0.05
const FALL = 0.85
// How far beyond the gutters its arms touch the pane's edges, in cells, and the title bar at the top, in pixels.
const LEFT = 4
const RIGHT = 2
const TITLE = 42
// How high it is itself, up to the tips of its ears.
const HEAD = 3.8

// The app eases a value to what the mod sets, this many seconds to e. Waited for, that takes over a second;
// but two frames of it tell already where it is going.
const EASE = 0.3
// Let go, it is drawn here alone, wherever it is, until the word of that and for so many steps more; then the figure
// on the bar takes over what is in its own region.
const HANDOVER = 26
// Whoever takes over starts right on top of the other, and stays there for so many steps: until that one is surely
// gone, however slow the app is. So one never sees two.
const HOLD = 8
// Back in the bar's region it is drawn here for so many steps more: the bar may be late.
const LINGER = 4
// Let go in the bar's region slower than this, in cells a step, it stays with the bar: up here it would be behind
// all that is written. SOFT in turns.ts is a little more.
const SOFT = 0.5
// The two hear of something up to so many seconds apart.
const SURE = 0.05
// It waits no longer than so many steps for a word.
const PATIENCE = 60
// Never faster than this, in cells a step, or one would lose sight of it.
const FASTEST_ASIDE = 4
const FASTEST_UP = 2.2

/** How wide the message box is, in the app's pixels: in a narrow pane the bar's columns, `width` if told, tell it. */
const cardOf = (width: number) => {
  const told = (width + 2.5) * 7.8156 - 27

  return width < 1 || abs(told - CARD) < 27 ? CARD : told
}

/**
 * How many of the app's pixels a point is. What the app names as the message box may be another box, one with
 * buttons above it or one not even seen: it is neither wide nor right above the window's end. Then the height of
 * the pane, told with the rows, knows it well enough, though that may be of the window as it was before.
 */
const scaleOf = (width: number, told: number) => {
  const byCard = max(1, cardOf(width) / max(1, (composer.z - composer.x) * size.x))
  const byHeight = max(1, ((told - 11.7) * ROW + 120) / size.y)

  const isLow = composer.y > 0 && composer.y * size.y < 70 && (composer.z - composer.x) * size.x > 300

  return size.x * size.y < MOST * 0.999 ? 1 : told < 15.5 || isLow || abs(byCard / byHeight - 1) < 0.05 ? byCard : byHeight
}

/** Whether what the app names is as wide as the message box is. */
const isCardOf = (width: number, scale: number) => abs((composer.z - composer.x) * size.x * scale - cardOf(width)) < 27

/** How high it is off the bar, whose top is at `ground`, when its head meets the title bar. */
const topOf = (ground: number, scale: number) => max(4, ((size.y - ground) * scale - TITLE) / ROW - HEAD)

/** The rows of the figure's own region, and how high it may fly, out of the one number told. */
const rowsOf = (told: number) => (told < 15.5 ? told : 14)
const highOf = (told: number) => (told < 15.5 ? told - HEAD : told - 16)

/**
 * Where a flight is drawn. The figure on the bar only guesses at how high the pane is, so the way up from where it
 * was let go is stretched a little to end at the true top. Below that, and in its own region, nothing is.
 */
const shownOf = (height: number, from: number, told: number, top: number) => {
  const line = rowsOf(told) - 3.2
  const start = clamp(from, line, max(line, top))
  const stretched = clamp((top - start) / max(0.5, highOf(told) - start), 0, 1.3)

  return min(top, height > start ? start + (height - start) * stretched : height)
}

/** How high the hand has it: its legs free, but pushed into the floor it is flat on it. */
const liftedTo = (height: number, most: number) => (height > -0.8 ? clamp(height, 0.8, most) : max(0, height + 1.6))

/** Its speed upwards a step later: the air brakes it the more the faster it falls. */
const fallen = (speedUp: number, fall: number) => speedUp - GRAVITY * (1 - (min(0, speedUp) / fall) * (min(0, speedUp) / fall))

/** 1 while it is moved or flies; held still for so many steps it calms down. */
const livelyOf = (idle: number) => 1 - clamp((idle - 20) / 20, 0, 1)

/** What the figure on the bar tells. */
const hand = values({
  // One more each time it is picked up, then odd, or let go, then even; after 8 comes 1. And, as there may be no
  // more than eight values, nine times how much it bounces: 0 for 50, up to 50 for 100, and 51 for 1 to 99 for 49.
  grab: [0, 1023],
  // What to add to the pointer's place and height. Let go, where that was: from its left wall at -16 to its right
  // one at 16, and from the bar at -16 to 96 rows up at 16.
  x: [-16, 16],
  y: [-16, 16],
  // Five times the speed it was let go with, once grab is even. While it is odd, where the pointer was at the
  // press, from the left edge of the bar's region at -16 to its right one at 16, and how high the figure was, less 8.
  speedX: [-16, 16],
  speedUp: [-16, 16],
  width: [0, 1023],
  gutter: [0, 511.5],
  // How high it may fly and 16; or, in a pane too low for all 14 rows of its own region, those it has. And 512 more
  // in December, when it wears a red hat.
  rows: [0, 1023],
})

/** How much of its speed a knock leaves, as on the bar. */
const keptOf = (usual: number, most: number, bounce: number) =>
  bounce < 50.5 ? (usual * bounce) / 50 : usual + ((most - usual) * (bounce - 50)) / 50

/** The speed told: its 10 bits know no 0, only a little to each side of it. */
const heard = (told: number) => (abs(told) < 0.03 ? 0 : told / 5)

/** Let go, it flies on faster than the hand was, up to `fastest`. */
const boost = (speed: number, most: number, fastest: number) => clamp(speed + (most * speed) / (abs(speed) + 0.5), -fastest, fastest)

// Fifteen texels: place, up and speed; the last place and up, and the swing; mode, the last grab seen and 1, rest of a
// step, age; where it was let go, the steps since then, and who draws it; how flat it is pressed and against what
// (0 the floor, 1 the ceiling, 2 right, 3 left), and how far off it is still drawn;
// then two for the values as they were a frame ago, and two for where they are going; the belly and the
// stretch, each with its speed; its last way aside, and where the bar's end and top are, as the last press on the
// figure told; where the last press came down, and how deep it is stuck in a corner;
// and for how many steps the hand has held still, how far it went aside and up in the last step,
// and how long the word of the press took to come; and the last hit that throws sparks up here: where, how many steps
// ago, and against what (as above) with how hard it was, 0 to 1, behind the point; and how many of the app's pixels a
// point is, and how wide the message box is in points.
// The mode is 0 on the bar, 1 in the hand, 2 in flight. The word that a press has picked it up comes late, and it may
// have been on something else: 3 while it is down without a word, 4 once it is let go. These two are never drawn.
// Who draws it: 0, each of the two what is in its own region; above 0 it is drawn here alone, for so many steps more.
/** How much being picked up pulls at it, as on the bar. */
const PLUCK = 0.1

const memory: Buffer = buffer({ size: [15, 1], float: 32, filter: 'nearest' }, p => {
  const a = memory.at(vec2(0, 0))
  const b = memory.at(vec2(1, 0))
  const c = memory.at(vec2(2, 0))
  const d = memory.at(vec2(3, 0))
  const e = memory.at(vec2(4, 0))
  const was1 = memory.at(vec2(5, 0))
  const was2 = memory.at(vec2(6, 0))
  const goal1 = memory.at(vec2(7, 0))
  const goal2 = memory.at(vec2(8, 0))
  const j = memory.at(vec2(9, 0))
  const k = memory.at(vec2(10, 0))
  const l = memory.at(vec2(11, 0))
  const n0 = memory.at(vec2(12, 0))
  let idle = n0.x
  let wentPlace = n0.y
  let wentUp = n0.z
  let delay = n0.w
  const s0 = memory.at(vec2(13, 0))
  let sparkPlace = s0.x
  let sparkUp = s0.y
  let sparkAge = min(99, s0.z + dt / STEP)
  let sparkSide = s0.w
  const isClear = dt > 0.002
  const part = 1 - exp(-max(dt, 0.002) / EASE)
  const goalOf = (value: number, was: number, goal: number) => (isClear ? was + (value - was) / part : goal)
  const packed = goalOf(hand.grab, was1.x, goal1.x)
  const nines = floor((floor(packed + 0.5) + 0.1) / 9)
  const bounce = mod(nines + 49, 100) + 1
  const keptSide = keptOf(0.6, 0.97, bounce)
  const keptCeiling = keptOf(0.3, 0.9, bounce)
  const keptFloor = keptOf(0.45, 0.9, bounce)
  const more = max(0, (bounce - 50) / 50)
  const wild = more * more
  const thin = 0.995 + 0.004 * wild
  const fall = min(FASTEST_UP, FALL + 3 * wild)
  const sliding = 0.8 + 0.17 * wild
  const grab = packed - nines * 9
  const gripX = goalOf(hand.x, was1.y, goal1.y)
  const gripY = goalOf(hand.y, was1.z, goal1.z)
  const toldX = goalOf(hand.speedX, was1.w, goal1.w)
  const toldUp = goalOf(hand.speedUp, was2.x, goal2.x)
  const width = goalOf(hand.width, was2.y, goal2.y)
  const gutters = goalOf(hand.gutter, was2.z, goal2.z)
  const room = goalOf(hand.rows, was2.w, goal2.w)
  let place = a.x
  let up = a.y
  let speedX = a.z
  let speedUp = a.w
  let lastPlace = b.x
  let lastUp = b.y
  let swing = b.z
  let swingSpeed = b.w
  let mode = c.x
  let seen = c.y
  let rest = c.z
  let age = c.w
  let fromPlace = d.x
  let fromUp = d.y
  let steps = d.z
  let own = d.w
  let hold = l.w
  let flat = e.x
  let side = e.y
  let offPlace = e.z
  let offUp = e.w
  let belly = j.x
  let bellySpeed = j.y
  let stretch = j.z
  let stretchSpeed = j.w
  let lastSpeed = k.x
  let barX = k.y
  let barY = k.z
  let pressX = l.x
  let pressY = l.y
  let corner = l.z
  // In flight it is drawn between its last two steps: how far behind the later one it was seen last.
  const behind = mode === 2 ? 1 - clamp(rest / STEP, 0, 1) : 0
  let lagPlace = -wentPlace * behind
  let lagUp = -wentUp * behind
  const squash = (against: number, amount: number) => {
    if (amount > flat) {
      flat = min(1, amount)
      side = against
    }
  }
  let lastRise = k.w

  const far = floor(width + 0.5) - 13.5
  const gutter = floor(gutters * 2 + 0.5) / 2
  const left = -far - gutter - LEFT
  const right = gutter + RIGHT
  const told = mod(floor(room + 0.5), 512)
  const scale = scaleOf(floor(width + 0.5), told)
  const column = COLUMN / scale
  const row = ROW / scale
  const end = composer.z * size.x + GAP / scale
  const isCard = isCardOf(floor(width + 0.5), scale)
  // While it is up the bar stays where the press told: the app may name another box in the midst of a flight.
  let isFound = barY > 0 || isCard ? 1 : 0
  if (barY <= 0 || (mode === 0 && isCard)) {
    barX = end
    barY = composer.w * size.y
  }

  let isDown = 0
  let isGone = 0
  let gone = 0
  let handX = 0
  let handY = 0
  let handAge = 0
  for (const one of pointers) {
    if (one.down > 0.5 && (one.gone <= 0 || isDown < 0.5)) {
      isDown = one.gone <= 0 ? 1 : 0
      isGone = 1 - isDown
      gone = one.gone
      handAge = one.age
      handX = (one.at.x - barX) / column
      handY = (one.at.y - barY) / row
    }
    // Where it came down: it may have moved before its first frame.
    if (one.down > 0.5 && one.age <= 0) {
      pressX = one.was.x
      pressY = one.was.y
    }
  }

  // A press begins; or one in the midst of a flight, right on it, which catches it.
  // Where it came down counts: a quick hand is far off by the first frame.
  const caughtX = (pressX - barX) / column
  const caughtY = (pressY - barY) / row
  const isNear = abs(caughtX + 7 - place) < 8 + 3 * min(3, abs(speedX)) && abs(caughtY - 1.5 - up) < 3 + 3 * min(1.5, abs(speedUp))
  const isCaught = mode === 2 && isDown > 0.5 && handAge < 0.1 && caughtY < rowsOf(told) && isNear
  if ((mode === 0 || mode === 4 || isCaught) && isDown > 0.5) {
    mode = 3
    lastPlace = handX
    lastUp = handY
    own = 0
    lagPlace = 0
    lagUp = 0
    wentPlace = 0
    wentUp = 0
    speedX = 0
    speedUp = 0
    swing = 0
    swingSpeed = 0
    offPlace = 0
    offUp = 0
    flat = 0
    belly = 0
    bellySpeed = 0
    stretch = 0
    stretchSpeed = PLUCK
    lastSpeed = 0
    lastRise = 0
    corner = 0
    idle = 0
    rest = 0
  }
  let top = topOf(barY, scale)
  // The height told at the press may be of another window. The word of the throw has it right; until then the
  // true top is a ceiling as good.
  let ceiling = mod(seen, 2) < 0.5 ? max(highOf(told), top) : highOf(told)
  const phase = floor(grab + 0.5)
  if (abs(phase - grab) < 0.2 && phase + 1 !== seen) {
    // The app may clear this buffer; all it needs is found again then, unless nothing has happened yet.
    const isLost = seen < 0.5
    const isHeld = mod(phase, 2) > 0.5
    const hasHand = isDown + isGone > 0.5
    seen = phase + 1
    if (isDown > 0.5 && isHeld) delay = handAge
    if (hasHand && isHeld && pressY > 0) {
      // Both know this press, so it tells where the bar is, whatever the app says. Aside that is good to a pixel or
      // two; where the app agrees it knows better.
      const cells = floor(width + 0.5) + 2 * gutter
      const near = pressX - (((toldX + 16) / 32) * cells - floor(width + 0.5) - gutter) * column
      const isExact = isCard && abs(near - end) < 3 / scale
      const barEnd = isExact ? end : near
      const barTop = pressY - (toldUp + 8 - gripY) * row
      const moreX = (barX - barEnd) / column
      const moreY = (barY - barTop) / row
      barX = barEnd
      barY = barTop
      isFound = 1
      handX += moreX
      handY += moreY
      if (mode === 3) {
        place += moreX
        up += moreY
        lastPlace += moreX
        lastUp += moreY
      }
    }

    top = topOf(barY, scale)
    ceiling = isHeld ? max(highOf(told), top) : highOf(told)

    if (isHeld && isGone > 0.5 && gone > SURE) {
      // Let go before the word of the press came: the bar has not heard either, and draws it until the next word.
      mode = 4
      own = 0
      steps = 0
    } else if (isHeld && isDown > 0.5) {
      if (mode > -1) {
        if (mode === 3) {
          place += gripX
          up += gripY
          lastPlace += gripX
          lastUp += gripY
        } else {
          // Caught in flight, or all of this had been cleared.
          place = handX + gripX
          up = handY + gripY
          lastPlace = place
          lastUp = up
          speedX = 0
          speedUp = 0
          swing = 0
          swingSpeed = 0
          belly = 0
          bellySpeed = 0
          stretch = 0
          stretchSpeed = PLUCK
          lastSpeed = 0
          lastRise = 0
          idle = 0
          rest = 0
        }
        mode = 1
        own = 0
        place = clamp(place, left, right)
        up = liftedTo(up, top)
        fromPlace = place
        fromUp = up
        // Until now the bar has drawn it, no further than its region goes: from there it comes after the hand.
        hold = HOLD
        lagPlace = 0
        lagUp = 0
        wentPlace = 0
        wentUp = 0
      }
    } else if (isHeld ? hasHand : mode > 0.5 || (isGone > 0.5 && !(isLost && phase < 0.5))) {
      // Let go. The figure on the bar tells where and how fast, and from there both reckon the very same flight. When
      // only the word of the press is here, but it is let go already, it goes by the pointer until the other comes.
      // Where it has been drawn until now, here or, no further than its region goes, on the bar:
      const isMine = !isHeld && (mode === 1 || (mode === 2 && own > 0))
      const wasPlace = place + lagPlace + offPlace
      const wasUp = (mode === 2 ? shownOf(up + lagUp, fromUp, told, top) : up) + offUp
      if (isGone > 0.5) {
        // Both count their steps from the moment it was let go.
        steps = floor(gone / STEP)
        rest = gone - steps * STEP - dt
      } else if (mode === 1) {
        // It slipped out of the hand: the bar's figure waits for this word too, and both set off now.
        steps = 0
        rest = 0
      }
      mode = 2
      fromPlace = isHeld ? clamp(handX + gripX, left, right) : left + ((gripX + 16) / 32) * (right - left)
      fromUp = isHeld ? liftedTo(handY + gripY, ceiling) : min(ceiling, (gripY + 16) * 3)
      place = fromPlace
      up = fromUp
      speedX = boost(isHeld ? speedX : heard(toldX), 7 * wild, FASTEST_ASIDE)
      speedUp = boost(isHeld ? speedUp : heard(toldUp), 3 * wild, FASTEST_UP)
      for (let n = 0; n < 60; n++) {
        if (n < steps && mode === 2) {
          speedUp = fallen(speedUp, fall)
          speedX *= thin
          place += speedX
          up += speedUp
          if (place > right || place < left) {
            place = clamp(place, left, right)
            speedX *= -keptSide
          }
          if (up > ceiling) {
            up = ceiling
            speedUp *= -keptCeiling
          }
          if (up <= 0) {
            up = 0
            const aside = place > 0 ? place : min(0, place + far)
            if (aside !== 0 && !(wild > 0 && -speedUp * keptFloor > 0.8)) {
              speedUp = 11 * GRAVITY
              speedX = clamp(-(aside + sign(aside) * 2) / 20, -3, 3)
            } else {
              if (speedUp < -0.25) {
                speedX *= sliding
                speedUp *= -keptFloor
              } else {
                speedX *= 0.8
                speedUp = 0
                if (abs(speedX) <= 0.08) mode = 0
              }
            }
          }
        }
      }
      // It stands already, yet until the bar shows it, it is drawn here.
      if (mode === 0) {
        mode = 2
        speedX = 0
        speedUp = 0
      }
      const isSoft = !isHeld && pow(heard(toldX) * heard(toldX) + heard(toldUp) * heard(toldUp) * 4, 0.5) < SOFT && fromUp < rowsOf(told) - 5.1 && fromPlace < gutter - 1.3 && fromPlace > 1.3 - far - gutter
      own = isHeld ? PATIENCE : isSoft ? min(own, LINGER) : HANDOVER
      hold = isMine && hold <= 0 ? 0 : HOLD
      offPlace = wasPlace - place
      offUp = wasUp - shownOf(up, fromUp, told, top)
      lagPlace = 0
      lagUp = 0
      wentPlace = 0
      wentUp = 0
      lastPlace = place
      lastUp = up
    }
  }
  if (mode === 1 || mode === 3) {
    if (isDown > 0.5) {
      // Counted from the press, as the figure on the bar does, so that both wobble alike.
      age = handAge / STEP
      const toPlace = handX + gripX
      const toUp = handY + gripY
      place = mode === 1 ? clamp(toPlace, left, right) : handX
      up = mode === 1 ? liftedTo(toUp, top) : handY
    } else {
      mode += 1
      const held = up
      if (mode === 2) up = isGone > 0.5 ? liftedTo(handY + gripY, ceiling) : min(up, ceiling)
      fromPlace = place
      fromUp = up
      if (mode === 2) {
        // Soft, and for a while in the bar's region: the bar keeps it.
        const isSoft = own <= 0 && pow(speedX * speedX + speedUp * speedUp * 4, 0.5) < SOFT
        speedX = boost(speedX, 7 * wild, FASTEST_ASIDE)
        speedUp = boost(speedUp, 3 * wild, FASTEST_UP)
        if (!isSoft) own = PATIENCE
        // Just heard of the press: the bar may not have, and draws it still. Then it waits for the next word.
        if (hold < HOLD - 4) hold = 0
      }
      lastPlace = place
      lastUp = up
      wentPlace = 0
      wentUp = 0
      steps = 0
      // Where it is drawn it goes on from there: what it is off by still fades.
      offPlace = mode === 2 ? offPlace : 0
      offUp = mode === 2 ? held + offUp - shownOf(up, fromUp, told, top) : 0
    }
  }

  // Another box is named, and no press has told where the bar is, or that is forgotten: better none than a wrong one.
  if (isFound < 0.5) mode = 0

  // What it is off by fades away with every frame, not with every step.
  const fading = pow(0.75, dt / STEP)
  offPlace *= fading
  offUp *= fading
  rest = min(rest + dt, STEP * 4)
  for (let i = 0; i < 4; i++) {
    if (mode > 0.5 && rest >= STEP) {
      rest -= STEP
      // In the hand it is counted from the press, above.
      if (mode === 2 || mode === 4) age += 1
      if (own > 0) own -= 1
      if (hold > 0 && !(mode === 2 && mod(seen, 2) < 0.5)) hold -= 1
      const oldPlace = place
      const oldUp = up
      flat *= 0.84
      let isStuck = 0
      if (mode === 1) {
        squash(2, (handX + gripX - right) * 0.12)
        squash(3, (left - handX - gripX) * 0.12)
        squash(1, (handY + gripY - top) * 0.12)
        squash(0, (-handY - gripY - 1.6) * 0.12)
        if ((place > right - 0.2 || place < left + 0.2) && (up > top - 0.2 || up < 1)) isStuck = 1
      }
      if (mode === 1 || mode === 3) {
        speedX = clamp(speedX * 0.6 + (place - lastPlace) * 0.4, -3, 3)
        speedUp = clamp(speedUp * 0.6 + (up - lastUp) * 0.4, -1.5, 1.5)
      } else {
        steps += 1
        if (mode === 4) {
          // No word came: the press was on something else.
          if (steps > PATIENCE) mode = 0
        } else {
          speedUp = fallen(speedUp, fall)
          speedX *= thin
          place += speedX
          up += speedUp
          if (place > right || place < left) {
            squash(place > right ? 2 : 3, abs(speedX) * 0.8)
            if (abs(speedX) > 0.5 && up > rowsOf(told) - 3) {
              sparkPlace = clamp(place, left, right)
              sparkUp = min(up, ceiling)
              sparkAge = 0
              sparkSide = (place > right ? 2 : 3) + min(0.99, abs(speedX) * 0.3)
            }
            if (up > ceiling - 4 || up < 4) corner = 1
            place = clamp(place, left, right)
            speedX *= -keptSide
          }
          if (up > ceiling) {
            up = ceiling
            squash(1, abs(speedUp) * 0.8)
            if (speedUp > 0.35 && up > rowsOf(told) - 3) {
              sparkPlace = place
              sparkUp = up
              sparkAge = 0
              sparkSide = 1 + min(0.99, speedUp * 0.5)
            }
            stretchSpeed -= abs(speedUp) * 0.2
            if (place > right - 4 || place < left + 4) corner = 1
            speedUp *= -keptCeiling
          }
          if (up <= 0) {
            up = 0
            steps = 100
            if (speedUp < -0.15) {
              squash(0, abs(speedUp) * 1.2)
              stretchSpeed -= abs(speedUp) * 0.2
            }
            const aside = place > 0 ? place : min(0, place + far)
            if (aside !== 0 && !(wild > 0 && -speedUp * keptFloor > 0.8)) {
              speedUp = 11 * GRAVITY
              speedX = clamp(-(aside + sign(aside) * 2) / 20, -3, 3)
            } else {
              if (speedUp < -0.25) {
                speedX *= sliding
                speedUp *= -keptFloor
              } else {
                speedX *= 0.8
                speedUp = 0
                if (abs(speedX) <= 0.08) {
                  speedX = 0
                  if (own <= 0) mode = 0
                }
              }
            }
          }
        }
      }
      corner = isStuck > 0.5 ? min(1, corner + 0.15) : corner * 0.95
      const aside = clamp(place - lastPlace, -2.5, 2.5)
      const rise = clamp(up - lastUp, -1.5, 1.5)
      idle = (mode === 1 || mode === 3) && abs(aside) + abs(rise) < 0.15 ? idle + 1 : 0
      const calm = 0.13 - 0.1 * livelyOf(idle)
      swingSpeed += -swing * 0.05 - swingSpeed * calm - aside * 0.14
      swing += swingSpeed
      if (abs(swing) > 3.6) {
        swing = clamp(swing, -3.6, 3.6)
        swingSpeed *= -0.3
      }
      bellySpeed += -belly * 0.16 - bellySpeed * calm - (aside - lastSpeed) * 0.42
      belly += bellySpeed
      if (abs(belly) > 2) {
        belly = clamp(belly, -2, 2)
        bellySpeed *= -0.3
      }
      stretchSpeed += -stretch * 0.12 - stretchSpeed * calm + (mode === 1 || mode === 3 ? rise * 0.05 + (rise - lastRise) * 0.12 : abs(rise) * 0.04)
      stretch += stretchSpeed
      if (stretch > 0.6 || stretch < -0.45) {
        stretch = clamp(stretch, -0.45, 0.6)
        stretchSpeed *= -0.3
      }
      wentPlace = place - oldPlace
      wentUp = up - oldUp
      if ((mode === 1 || mode === 2) && (up >= rowsOf(told) - 5.1 || place > gutter - 1.3 || place < 1.3 - far - gutter)) own = max(own, LINGER)
      lastSpeed = aside
      lastRise = rise
      lastPlace = place
      lastUp = up
    }
  }

  // In its own region the figure on the bar is drawn so far at most.
  if (hold > 0 && (mode === 1 || mode === 2)) {
    const isUp = mode === 2 ? shownOf(up, fromUp, told, top) : up
    offPlace = clamp(place, 1 - far - gutter, gutter - 1) - place
    offUp = min(isUp, rowsOf(told) - (room > 511.5 ? 4.8 : 4)) - isUp
  } else hold = 0

  if (p.cell.x > 4.5 && p.cell.x < 5.5) return vec4(hand.grab, hand.x, hand.y, hand.speedX)
  if (p.cell.x > 5.5 && p.cell.x < 6.5) return vec4(hand.speedUp, hand.width, hand.gutter, hand.rows)
  if (first) {
    // Nothing to compare with yet: the next frame knows.
    if (p.cell.x > 8.5) return vec4(0, 0, 0, 0)
    if (p.cell.x > 7.5) return vec4(hand.speedUp, hand.width, hand.gutter, hand.rows)

    return p.cell.x > 6.5 ? vec4(hand.grab, hand.x, hand.y, hand.speedX) : vec4(0, 0, 0, 0)
  }
  if (p.cell.x < 0.5) return vec4(place, up, speedX, speedUp)
  if (p.cell.x < 1.5) return vec4(lastPlace, lastUp, swing, swingSpeed)
  if (p.cell.x < 2.5) return vec4(mode, seen, rest, age)
  if (p.cell.x < 3.5) return vec4(fromPlace, fromUp, steps, own)
  if (p.cell.x < 4.5) return vec4(flat, side, offPlace, offUp)
  if (p.cell.x < 7.5) return vec4(packed, gripX, gripY, toldX)
  if (p.cell.x < 8.5) return vec4(toldUp, width, gutters, room)
  if (p.cell.x < 9.5) return vec4(belly, bellySpeed, stretch, stretchSpeed)
  if (p.cell.x < 10.5) return vec4(lastSpeed, barX, isFound > 0.5 ? barY : 0, lastRise)
  if (p.cell.x < 11.5) return vec4(pressX, pressY, corner, hold)

  if (p.cell.x < 12.5) return vec4(idle, wentPlace, wentUp, delay)

  if (p.cell.x < 13.5) return vec4(sparkPlace, sparkUp, sparkAge, sparkSide)

  return vec4(scale, isCard ? (composer.z - composer.x) * size.x : cardOf(floor(width + 0.5)) / scale, 0, 0)
})

/** How much of a pixel at x, y a rectangle covers, all in cells. */
const covers = (x: number, y: number, left: number, top: number, w: number, tall: number) =>
  clamp(min(x - left, left + w - x) * COLUMN + 0.5, 0, 1) * clamp(min(y - top, top + tall - y) * ROW + 0.5, 0, 1)

/** A number from 0 to 1 that looks random and is the same for the same n. */
const chance = (n: number) => {
  const wild = sin(n * 127.1 + 11.7) * 43758.5453

  return wild - floor(wild)
}

const figure = picture(p => {
  // Most of the time nothing is up here: then there is nothing to reckon.
  if (memory.at(vec2(2, 0)).x < 0.5 && memory.at(vec2(13, 0)).z >= 22) return vec4(0, 0, 0, 0)
  const a = memory.at(vec2(0, 0))
  const b = memory.at(vec2(1, 0))
  const c = memory.at(vec2(2, 0))
  const d = memory.at(vec2(3, 0))
  const goal = memory.at(vec2(8, 0))
  const goal1 = memory.at(vec2(7, 0))
  const k = memory.at(vec2(10, 0))
  // Its steps are fewer than the frames: it is drawn between the last two of them, in the hand right where that is.
  const isMoving = c.x > 1.5 && c.x < 2.5
  const share = clamp(c.z / STEP, 0, 1)
  const late = 1 - share
  const went = memory.at(vec2(12, 0))
  const flownTo = isMoving ? a.x - went.y * late : a.x
  const flownUp = isMoving ? a.y - went.z * late : a.y
  const told = mod(floor(goal.w + 0.5), 512)
  const measured = memory.at(vec2(14, 0))
  const scale = max(1, measured.x)
  const column = COLUMN / scale
  const row = ROW / scale
  const ground = k.z
  const end = k.y
  const high = p.point.y - ground
  const rows = rowsOf(told)
  const far = goal.y - 13.5
  const right = goal.z + RIGHT
  const left = -far - goal.z - LEFT
  const isKnown = goal.y > 1
  const at = flownTo
  const height = flownUp
  // Both figures fly between the same walls, reckoned in whole cells, which may be a little off. So the way
  // beyond the bar's figure is stretched to end at the pane's real edges. The pane
  // ends with the window, unless another is beside it, and the bar is in its middle.
  const toldEnd = end + goal.z * column
  const paneRight = abs(size.x - toldEnd) < 40 / scale ? size.x : toldEnd
  const toldStart = end + (left - 12) * column
  const mirrored = 2 * (end - GAP / scale) - measured.y - paneRight
  const paneLeft = abs(mirrored - toldStart) < 40 / scale ? mirrored : toldStart
  const top = topOf(ground, scale)

  // Sparks where it has hit a side up here, as effects.ts does it on the bar.
  const s = memory.at(vec2(13, 0))
  const against = floor(s.w)
  let sparks = 0
  if (against > 0.5 && s.z < 22 && isKnown) {
    const sparkUp = shownOf(s.y, d.y, told, top)
    const sparkX = against < 1.5 ? end + (s.x - 7) * column : against < 2.5 ? paneRight : paneLeft
    const sparkY = ground + (sparkUp + (against < 1.5 ? 2.9 : 1.5)) * row
    const fromX = (p.point.x - sparkX) / column
    const fromY = (sparkY - p.point.y) / row
    // Each spark has a lane of its own, so only the one of this pixel's lane is reckoned.
    const flown = (0.5 + (s.w - against) * 0.8) * (1.02 - exp(-s.z * 0.12))
    const sag = s.z * s.z * 0.006
    const beside = against < 1.5 ? fromX : (fromY - sag) * 2
    const away = against < 1.5 ? (fromY - sag) * 2 : against < 2.5 ? -fromX : fromX
    const lane = floor(beside / flown + 5)
    if (lane > -0.5 && lane < 9.5) {
      const off = max(abs(beside - (lane - 4.5) * flown), abs(away - (2 + 6 * chance(floor(s.x + s.y * 10) + lane * 3.7)) * flown))
      sparks = clamp((0.28 - off) * COLUMN + 0.5, 0, 1) * (1 - s.z / 22)
    }
  }
  const glow = vec4(sparks, sparks * 0.8, sparks * 0.35, sparks)
  if (c.x < 0.5 || c.x > 2.5) return glow
  // The figure on the bar shows itself, whole, up to where its head meets the end of its rows, and as far aside
  // as the app does not cut it. The two overlap a little, so that there is never none.
  const lineRight = goal.z - 1.3
  const lineLeft = 1.3 - far - goal.z
  // In December its hat needs some of them. Just let go it is drawn here alone, down there too.
  if (d.w < 0.5 && height < rows - (goal.w > 511.5 ? 5.1 : 4.3) && (!isKnown || (at < lineRight && at > lineLeft))) return glow

  if (isKnown && (p.point.x < paneLeft || p.point.x > paneRight)) return vec4(0, 0, 0, 0)
  const moreRight = (paneRight - end) / column + 2 - right
  const moreLeft = (paneLeft - end) / column + 12 - left
  // What it is still off by fades away, and never takes it beyond the walls.
  const e = memory.at(vec2(4, 0))
  const isHeldBack = memory.at(vec2(11, 0)).w > 0.5
  const off = isHeldBack ? clamp(at, 1 - far - goal.z, goal.z - 1) : isKnown ? clamp(at + e.z, left, right) : at + e.z
  const aloof = (max(0, off - lineRight) / (right - lineRight)) * moreRight + (max(0, lineLeft - off) / (lineLeft - left)) * moreLeft
  const place = off + (isKnown ? aloof : 0)

  const isFlying = c.x > 1.5
  const shownUp = isFlying ? shownOf(height, d.y, told, top) : height
  const up = isHeldBack ? min(shownUp, rows - (goal.w > 511.5 ? 4.8 : 4)) : min(top, shownUp + e.w)

  // Out of the squeeze first: thinner towards the side it is pressed against, wider along it. In a corner both
  // sides press it at once: thin and low, it trembles, and swells out to where it is free.
  const age = isMoving ? c.w - late : c.w
  const flat = isMoving ? e.x * pow(0.84, share) : e.x
  const corner = memory.at(vec2(11, 0)).z
  const lively = livelyOf(went.x)
  const isRight = at > (left + right) / 2
  const isHigh = up > top / 2
  const isUpright = e.y < 1.5
  const wide = mix(isUpright ? 1 + 0.45 * flat : 1 - 0.5 * flat, 0.42, corner)
  const tall = mix(isUpright ? 1 - 0.5 * flat : 1 + 0.3 * flat, 0.52, corner)
  const midX = mix(isUpright ? 33 : e.y < 2.5 ? 38 : 28, isRight ? 38 : 28, corner)
  const midY = mix(e.y < 0.5 ? 8.9 : e.y < 1.5 ? 6 : 7.45, isHigh ? 6 : 8.9, corner)
  const j = memory.at(vec2(9, 0))
  const swing = clamp(b.z - b.w * late, -3.6, 3.6)
  const belly = clamp(j.x - j.y * late, -2, 2)
  const stretch = clamp(j.z - j.w * late, -0.45, 0.6)
  const pulled = stretch * (1 - corner)
  // Swollen or pressed flat it is wider, and gives way to the edge; and its jelly does not swing through it.
  const freeLeft = isKnown ? max(0, off - left) : 99
  const freeRight = isKnown ? max(0, right - off) : 99
  const swollen = (1 - 0.45 * pulled) * (1 - 0.45 * pulled)
  const more = (isUpright ? 5 * swollen * wide - 5 : 5 * (swollen - 1) * wide) * (1 - corner)
  // Pulled thin against a side, it stays right at it.
  const thin = isUpright ? 0 : max(0, -more) * min(1, flat * 4)
  const giveWay = max(0, more - freeLeft) - max(0, more - freeRight) + (e.y < 2.5 ? thin : -thin)
  const outX = (p.point.x - end) / column - place - giveWay + 40
  const outY = 9 + up - high / row

  // Thin lines trailing behind it, as effects.ts does it on the bar. A row is twice as high as a column is wide.
  let trail = 0
  let trailRed = 0.725
  let trailGreen = 0.792
  let trailBlue = 0.839
  const fast = pow(a.z * a.z + a.w * a.w * 4, 0.5)
  const nines = floor((floor(goal1.x + 0.5) + 0.1) / 9)
  const isHot = mod(nines + 49, 100) + 1 > 84.5 && fast > 2
  const force = min(1, (fast - 0.9) / 1.6)
  const fromX = outX - 33
  const fromUp = (7.45 - outY) * 2
  const back = -(fromX * a.z + fromUp * a.w * 2) / max(0.01, fast)
  const beside = (fromUp * a.z - fromX * a.w * 2) / max(0.01, fast)
  if (c.x > 1.5 && c.x < 2.5 && force > 0) {
    const long = 3 + 6 * force
    if (isHot) {
      // From the eighth level on it burns like a comet, in squares of flame as wild.ts has them.
      const cell = floor((back - 2) / 1.1)
      const lane = floor(beside / 1.1 + 0.5)
      if (cell > -0.5 && cell < 8.5 && abs(lane) < 3.5) {
        const heat = 1 - cell / 9 - abs(lane) * 0.13 + (chance(cell * 7.3 + lane * 3.1 + floor(c.w / 2) * 1.7) - 0.5) * 0.6
        if (heat > 0.12) trail = min(1, heat * 1.6) * min(1, fast - 2)
        trailRed = heat > 0.28 ? 1 : 0.847
        trailGreen = heat > 0.75 ? 0.941 : heat > 0.5 ? 0.725 : heat > 0.28 ? 0.478 : 0.251
        trailBlue = heat > 0.75 ? 0.69 : heat > 0.5 ? 0.239 : 0.169
      }
    }
    const n = clamp(floor(beside / 1.75 + 2.5), 0, 4)
    const along = (back - 3 - mod(c.w * 0.7 + n * 1.7, 2.5)) / long
    if (!isHot && along > 0 && along < 1) trail = clamp((0.1 - abs(beside - (n - 2) * 1.75)) * COLUMN + 0.5, 0, 1) * (1 - along)
    if (!isHot) trail *= 0.85 * force
  }
  // Carried along it loses sparkles, one to each lane behind it.
  if (c.x > 0.5 && c.x < 1.5 && fast > 0.35) {
    const lane = floor(beside / 1.5 + 0.5)
    const gone = mod(c.w * 0.03 + lane * 0.37 + 9, 1)
    if (abs(lane) < 3.5) {
      trail = clamp((0.6 * (1 - gone) - abs(back - 4.5 - gone * 9) - abs(beside - lane * 1.5)) * COLUMN, 0, 1) * min(1, (fast - 0.35) * 1.6)
      trailRed = 1
      trailGreen = 0.86
      trailBlue = 0.46
    }
  }
  // Shaken wildly in the hand, it sweats: a drop to each lane beside it, as sparkle.ts does it on the bar.
  if (c.x > 0.5 && c.x < 1.5) {
    const much = clamp((pow(b.z * b.z + b.w * b.w * 20.25, 0.5) - 1.8) / 1.2, 0, 1)
    const far = abs(fromX)
    const down = (outY - 7.45) * 2 - (far - 4) * (far - 4) * 0.06
    const lane = floor(down / 1.2)
    if (much > 0 && far > 4 && far < 10 && lane > -4.5 && lane < 1.5) {
      trailRed = 0.561
      trailGreen = 0.827
      trailBlue = 1
      const share = mod(c.w * 0.045 + chance(lane * 3.1 + sign(fromX) * 7), 1)
      trail = clamp((0.2 - max(abs(far - 4.5 - share * 5), abs(down - (lane + 0.5) * 1.2))) * COLUMN + 0.5, 0, 1) * much * min(1, share * 8) * min(1, (1 - share) * 1.4)
    }
  }
  // The ring where it was let go with a swing up here.
  if (c.x > 1.5 && c.x < 2.5 && d.z < 14 && d.y > rows - 3 && fast > 1.8) {
    const overX = (p.point.x - end) / column - d.x + 7
    const overY = ((p.point.y - ground) / row - d.y - 1.5) * 2
    const ring = clamp((0.3 - abs(pow(overX * overX + overY * overY, 0.5) - 3 - d.z * 0.8)) * COLUMN + 0.5, 0, 1) * 0.9 * (1 - d.z / 14)
    if (ring > trail) {
      trail = ring
      trailRed = 0.933
      trailGreen = 0.965
      trailBlue = 0.984
    }
  }
  const clear = 1 - sparks
  if (outY < 2 || outY > 13 || outX < 18 || outX > 48) {
    return vec4(sparks + trailRed * trail * clear, sparks * 0.8 + trailGreen * trail * clear, sparks * 0.35 + trailBlue * trail * clear, sparks + trail * clear)
  }

  // Then out of the jelly: pulled long, its feet and its belly aside, a wave through it, and its middle swollen.
  // Near the ground its feet hold on to it, in the air its head.
  const firm = 1 - corner * 0.8
  const planted = clamp(1 - flownUp / 2, 0, 1)
  const squeezed = midX + (outX - midX) / wide
  const swollenTall = tall * (1 + 0.45 * corner * sin(PI * clamp((squeezed - 28) / 10, 0, 1)))
  const y = 6 + (midY + (outY - midY) / swollenTall + 2.9 * pulled * planted - 6) / (1 + pulled)
  const swollenWide = wide * (1 + 0.3 * corner * sin(PI * clamp((y - 6) / 2.9, 0, 1)))
  const across = 33 + (midX + (outX + sin(age * 2.1) * 0.12 * corner * lively - midX) / swollenWide - 33) / (1 - 0.45 * pulled)
  const low = max(0, y - 6) / 2.9
  const sway = (swing + sin(age * 0.3) * 0.7 * lively * (1 - planted)) * firm
  const bend = PI * min(1, low)
  const ripple = clamp(j.y * 1.5, -1, 1)
  const aside = sway * (pow(low, 1.4) - planted) + (belly * 0.8 * sin(bend) + ripple * 0.6 * sin(2 * bend)) * firm
  // The bar's region ends a little before the pane does on the left; both swing alike.
  const leanMost = -max(0, freeLeft - LEFT + 1.5)
  const leaning = clamp(aside, leanMost, freeRight)
  const x = 33 + (across - leaning - 33) / (1 - 0.45 * pulled * sin(PI * clamp((y - 6) / 2.1, 0, 1)))
  const kick = sin(age * 0.45) * 0.4 * lively
  const wave = sin(age * 0.375) * 0.5 * lively
  const armLeft = clamp(0.5 + wave - stretch * 1.5 + swing * 0.2, -0.6, 1.1) * 0.9
  const armRight = clamp(0.5 - wave - stretch * 1.5 - swing * 0.2, -0.6, 1.1) * 0.9
  const look = clamp(belly * 0.5, -0.9, 0.9) * firm
  const bob = clamp(j.w * -1.5, -0.25, 0.3) * firm

  // Its right half is as its left one, but for its tail: folded, one of them does.
  const half = x > 33 ? 66 - x : x
  const isInner = half > 31.2
  const legs = covers(half, y, isInner ? 31.5 : 30, 8, 0.9, isInner ? 0.9 - kick : 0.9 + kick)
  // Its body with its ears, those in three steps.
  const body = covers(half, y, 29.5, 5.25, y > 6 ? 9 : y > 5.75 ? 2 : y > 5.5 ? 1.5 : 1, 2.85)
  const hem = y > 7.85 ? 1 : 0
  const arm = x > 33 ? armRight : armLeft
  const out = 1.6 * min(1, abs(arm) * 1.11)
  // Its tail moves as the place it grows from does, at 7.35, and folds in at the pane's edge.
  const wag = min(freeRight - 0.55, clamp(sway * -0.3, -1, 1) * 0.5)
  const tailAside = clamp(sway * (0.343 - planted) + (belly * 0.795 + ripple * 0.129) * firm, leanMost, freeRight)
  const tailX = 33 + (across - tailAside - 33) / (1 - 0.405 * pulled)
  const arms = max(covers(half, y, 29.6 - out, 6.9 - arm, out, 0.55), covers(tailX, y, y > 7.35 ? 36 : y > 7.05 ? 37.1 + wag / 2 : 37.6 + wag, 6, y > 7.35 ? 1.35 : 0.95, 1.65))
  // Pink in its ears, and its nose.
  const pink = (y > 7 && y < 7.25 && half > 32.5) || (y > 5.75 && y < 6 && half > 30 && half < 30.5)
  // Its red hat, as scene.ts has it: three steps of red, and white. Each row has only one of them.
  const isBrim = y > 5.7
  const isFur = isBrim || (x > 34.9 && y > 4.75)
  const hatLeft = isBrim ? 31.2 : y > 5.3 ? 31.5 : y > 4.95 ? 32 : 33
  const hatRight = isBrim ? 34.8 : isFur ? 35.6 : y > 5.3 ? 34.5 : y > 4.95 ? 34.7 : 35.2
  const hat = goal.w > 511.5 ? covers(x, y, hatLeft, 4.55, hatRight - hatLeft, isBrim ? 1.55 : isFur ? 0.7 : 1.3) : 0
  // In a corner it squeezes its eyes shut.
  const lid = mix(0.9, 0.2, corner)
  const eyeY = 6.75 - lid / 2 - bob
  const eyeX = x - look > 33 ? x - look - 3.1 : x - look
  const eyes = covers(eyeX, y, 31 - corner * 0.3, eyeY, 0.9 + corner * 0.6, lid)
  // White in their upper right.
  const eyeInk = corner < 0.5 && eyeX > 31.45 && y < 6.55 - bob

  // And sees stars: three go round it, on the side where there is room.
  let stars = 0
  const middleX = midX + (33 - midX) * 0.66 + (isRight ? -2 : 2)
  const middleY = midY + (7.45 - midY) * 0.66 + (isHigh ? 0.9 : -0.9)
  for (let n = 0; n < 3; n++) {
    const turn = age * 0.16 + n * 2.0944
    const starX = middleX + sin(turn + PI / 2) * 5
    const starY = middleY + sin(turn) * 1.7
    // A cross: wide in its middle, and narrow above and below.
    const arm = abs(outY - starY) < 0.09 ? 0.55 : 0.18
    stars = max(stars, covers(outX, outY, starX - arm, starY - 0.27, arm * 2, 0.54))
  }
  stars *= clamp(corner * 3 - 0.6, 0, 1)
  // #6b5cb8 under #8a7bd8, then the eyes in #2b1d17.
  let red = 0.42
  let green = 0.361
  let blue = 0.722
  const skin = max(body * (1 - hem), arms)
  red += ((pink ? 0.949 : 0.541) - red) * skin
  green += ((pink ? 0.627 : 0.482) - green) * skin
  blue += ((pink ? 0.71 : 0.847) - blue) * skin
  red += ((eyeInk ? 1 : 0.169) - red) * eyes
  green += ((eyeInk ? 1 : 0.114) - green) * eyes
  blue += ((eyeInk ? 1 : 0.09) - blue) * eyes
  red += ((isFur ? 0.957 : 0.851) - red) * hat
  green += ((isFur ? 0.957 : 0.267) - green) * hat
  blue += ((isFur ? 0.957 : 0.247) - blue) * hat
  // The stars in #ffd45e, over all of it.
  red += (1 - red) * stars
  green += (0.831 - green) * stars
  blue += (0.369 - blue) * stars
  const alpha = max(max(max(legs, body), arms), max(stars, hat))

  // Behind it the trail, before it the sparks.
  const through = (1 - alpha) * trail

  return vec4(
    sparks + (red * alpha + trailRed * through) * clear,
    sparks * 0.8 + (green * alpha + trailGreen * through) * clear,
    sparks * 0.35 + (blue * alpha + trailBlue * through) * clear,
    sparks + (alpha + through) * clear,
  )
})

export default shader({ fps: 60, passes: [memory, figure] })
