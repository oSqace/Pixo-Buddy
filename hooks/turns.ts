// Who draws the figure, this one on the bar or the one on the backdrop: never both. And how fast time goes.

/** The backdrop hears of something a frame or two after it is known here that it was passed on: so many steps. */
const HEARD = 2
/** So many steps after that this figure draws again what is in its own region: a little before HANDOVER in sky.ts ends. */
const HANDOVER = 20
/** It waits no longer than so many steps to be heard. */
const PATIENCE = 60

export type Turns = {
  /**
   * Who draws it off the ground: each of the two what is in its own region, or only the one on the bar, or only the
   * backdrop. So there is never more than one, however long a word takes from here to there.
   */
  share: 'both' | 'bar' | 'sky'
  /** The grab it waits for to be heard, for how many steps it does, and how many have gone since it was. */
  said: number | null
  waited: number
  heardFor: number
  /** Let go softly in its own region: then it stays here, as the backdrop is behind all that is written. */
  isSoft: boolean
}

export const newTurns = (): Turns => ({ share: 'both', said: null, waited: 0, heardFor: 0, isSoft: false })

/** The number of the next grab, as the mod counts them: odd in the hand, even let go. */
const nextGrab = (last: number, isHeld: boolean) => ((last + (isHeld ? last % 2 : 1 - (last % 2))) % 8) + 1

/** It was picked up or let go, and the mod is told so; `heard` is the last grab it is known to have passed on. */
export const expectWord = (turns: Turns, heard: number, isHeld: boolean, share: Turns['share'], isSoft = false) => {
  turns.said = nextGrab(turns.said ?? heard, isHeld)
  turns.waited = 0
  turns.heardFor = 0
  turns.share = share
  turns.isSoft = isSoft
}

/** One step on. In the hand each of the two draws its own region; let go, for a while only the backdrop does. */
export const takeTurns = (turns: Turns, heard: number, isHeld: boolean) => {
  if (turns.said === null) return
  turns.waited += 1
  if (turns.heardFor === 0 && heard !== turns.said && turns.waited < PATIENCE) return
  turns.heardFor += 1
  if (turns.heardFor < HEARD) return
  const isMine = isHeld || turns.isSoft
  if (!isMine) turns.share = 'sky'
  if (isMine || turns.heardFor >= HANDOVER) {
    turns.share = 'both'
    turns.said = null
  }
}

/** Milliseconds that really passed, where there is a clock. */
export const clock = (): number | null => {
  try {
    const now = typeof performance === 'object' ? performance.now() : Date.now()

    return Number.isFinite(now) ? now : null
  } catch {
    return null
  }
}

/**
 * How long each beat of a timer of `every` milliseconds really was. On a busy computer it beats slower, and counted
 * alone the figure would fall behind the one on the backdrop, which goes by real time. Beats made up for in a burst
 * are left out again: those are 0. skip forgets what has passed since the last beat: a flight begins right now.
 */
export const pacer = (every: number, now: () => number | null) => {
  let beats = 0
  let begun: number | null = null
  let isReal = false
  let counted = 0
  let made = 0

  const beat = (): number => {
    const at = now()
    if (at === null) return every
    begun ??= at
    if (!isReal) {
      // A test turns the clock by hand, faster than any real one goes: there the beats count.
      beats += 1
      if (beats >= 60) {
        isReal = at - begun > 700
        beats = 0
        begun = at
      }

      return every
    }
    counted += every
    const behind = at - begun - counted
    if (behind > 6) {
      counted += behind
      made = Math.min(400, made + behind)

      return every + Math.min(400, behind)
    }
    if (behind < -10 && made > 0) {
      counted -= every
      made -= every

      return 0
    }

    return every
  }

  const skip = () => {
    const at = now()
    if (!isReal || at === null || begun === null) return
    const behind = Math.max(0, at - begun - counted)
    counted += behind
    made = Math.min(400, made + behind)
  }

  return { beat, skip }
}

/** So slow, five times what sky.ts has as SOFT and a little more: at the border of the two, rather both than none. */
export const SOFT = 0.7
