/** What Claude is at, for the screen on the desk. */
export type Activity =
  | 'think'
  | 'code'
  | 'read'
  | 'search'
  | 'run'
  | 'test'
  | 'git'
  | 'web'
  | 'agent'
  | 'plan'
  | 'chat'
  | 'image'

export type Work = { isBusy: boolean; activity: Activity }

export type BuddyProps = {
  isWorking: boolean
  activity: Activity
  /** Grows by one now and then while you type, which keeps it awake. */
  touch: number
  isTerminal: boolean
  /** The columns it has to walk on. */
  width: number
  /** The columns on each side of them that it may fly over. */
  gutter: number
  /** The rows of its own region. */
  height: number
  /** How high it may fly where the backdrop draws it: about where its head meets the pane's top. */
  high: number
  /** Whether the backdrop draws it above those rows, so that it may leave them. */
  hasSky: boolean
  /** How much it bounces, 1 to 100. */
  bounce: number
  /** How often it was brought back with /pixo on: each time it starts anew. */
  round: number
  /** How often a level was set: each time it shows at once how it bounces now. */
  hop: number
  /** Sent to sleep with /pixo sleep, until you wake it. */
  isAsleep: boolean
  /** In December it wears a red hat, and it snows. */
  isWinter: boolean
  /** The last grab passed on to the backdrop: so it knows when that has heard of a press. */
  heard: number
}

/** The slider for how much it bounces. */
export type SliderProps = { level: number; columns: number; isTerminal: boolean }

/** The figure in your hand, for the backdrop: what to add to the pointer's place and height off the bar; let go, where that was, and five times its speed. */
export type Lift = {
  /** One more each time it is picked up, then odd, or let go, then even; after 8 comes 1. */
  grab: number
  x: number
  y: number
  speedX: number
  speedUp: number
  width: number
  gutter: number
  /** How high it may fly and 16; or, in a pane too low for all 14 rows of the figure's region, those it has. */
  rows: number
}

declare module 'claude-code' {
  interface PluginState {
    'pixo-buddy': { touch: number; work: Work; lift: Lift; noSky: boolean; bounce: number; isOff: boolean; round: number; hop: number; isAsleep: boolean; pats: number }
  }
}
