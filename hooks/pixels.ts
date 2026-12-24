/** A filled rectangle, in character cells of the figure's region. */
export type Shape = { x: number; y: number; w: number; h: number; color: string }

export const WIDTH = 40
export const HEIGHT = 9
export const GROUND = 8.9
export const FUR = '#8a7bd8'
export const DARK = '#2b1d17'

const PALETTE: Record<string, string> = {
  K: DARK,
  // Cool enough to show on a white page, light enough for a dark one.
  W: '#d3e6f5',
  w: '#9dbcd4',
  O: '#f08a24',
  R: '#d9443f',
  G: '#4aa35a',
  g: '#2f7a43',
  Y: '#f6c945',
  B: '#4a86d8',
  b: '#a9d3f5',
  N: '#8a5a3a',
  S: '#8c8c8c',
  P: '#f2a0b5',
  V: '#6f5bb5',
}

export const rect = (x: number, y: number, w: number, h: number, ink: string): Shape => ({
  x,
  y,
  w,
  h,
  color: PALETTE[ink] ?? ink,
})

const PX = 0.5
const PY = 0.25

/** Pixel art from rows of palette letters, standing on `bottom`. */
export const sprite = (rows: readonly string[], x: number, bottom = GROUND): Shape[] =>
  rows.flatMap((row, r) =>
    [...row.matchAll(/([^ ])\1*/g)].map(run =>
      rect(
        x + (run.index ?? 0) * PX,
        bottom - (rows.length - r) * PY,
        run[0].length * PX,
        PY + 0.02,
        run[0][0] ?? 'K',
      ),
    ),
  )

export type Block = { ink: string; x: number; y: number; w: number; h: number }

/**
 * Pixel art in as few blocks as it takes, in pixels, to be drawn in this order: what is drawn later may lie on what
 * was drawn before. Each block costs time in every picture.
 */
export const blocksOf = (rows: readonly string[]): Block[] => {
  const counts = new Map<string, number>()
  for (const ink of rows.join('')) if (ink !== ' ') counts.set(ink, (counts.get(ink) ?? 0) + 1)
  const inks = [...counts.keys()].sort((a, b) => counts.get(b)! - counts.get(a)!)
  const rank = (x: number, y: number) => inks.indexOf(rows[y]?.[x] ?? ' ')

  return inks.flatMap((ink, i) => {
    const done = new Set<number>()
    const blocks: Block[] = []
    const isOpen = (x: number, y: number) => rank(x, y) === i && !done.has(y * 100 + x)
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x += 1) {
        if (!isOpen(x, y)) continue
        let w = 1
        for (let to = x + 1; rank(to, y) >= i; to += 1) if (isOpen(to, y)) w = to - x + 1
        const across = Array.from({ length: w }, (_, n) => x + n)
        let h = 1
        while (across.every(at => rank(at, y + h) >= i) && across.some(at => isOpen(at, y + h))) h += 1
        for (let down = 0; down < h; down += 1) for (const at of across) done.add((y + down) * 100 + at)
        blocks.push({ ink, x, y, w, h })
      }
    })

    return blocks
  })
}
