// The figure in the mobile app. That runs no surface module, so here it is one drawing that moves by itself.
import { BUBBLE, placeAt, restAt, trickAt, viewOfPlan } from './idle'
import type { Plan } from './idle'
import { shapesOf, STILL } from './scene'
import type { View } from './scene'
import type { Shape } from './pixels'
import { working } from './work'

const COLUMNS = 46
const ROWS = 9
// A cell of the drawing, in its own units.
const X = 10
const Y = 20
const TICK = 0.15

export type Mood = 'idle' | 'asleep' | 'working'

const n = (value: number) => String(Math.round(value * 10) / 10)

/** Shapes as paths: neighbours of one color are one. */
const pathsOf = (all: readonly Shape[]): string[] => {
  const paths: { color: string; d: string }[] = []
  for (const { x, y, w, h, color } of all) {
    // A paw that is not out.
    if (w < 0.05) continue
    const d = `M${n(x * X)} ${n(y * Y)}h${n(w * X)}v${n(h * Y)}h${n(-w * X)}z`
    const last = paths[paths.length - 1]
    if (last?.color === color) last.d += d
    else paths.push({ color, d })
  }

  return paths.map(({ color, d }) => `<path fill="${color}" d="${d}"/>`)
}

/** Pictures shown one after another, over and over: what all begin with is drawn once, and so is one that comes again. */
const filmOf = (pictures: readonly (readonly Shape[])[], seconds: number, name: string): { css: string; body: string } => {
  const drawn = pictures.map(pathsOf)
  const first = drawn[0] ?? []
  let same = 0
  while (same < first.length && drawn.every(one => one[same] === first[same])) same += 1
  const seen = new Map<string, number[]>()
  drawn.forEach((one, i) => {
    const rest = one.slice(same).join('')
    seen.set(rest, [...(seen.get(rest) ?? []), i])
  })
  const at = (i: number) => `${Math.round((i / pictures.length) * 100000) / 1000}%`
  let css = `.${name}{visibility:hidden;animation-duration:${seconds}s;animation-timing-function:step-end;animation-iteration-count:infinite}`
  let body = first.slice(0, same).join('')
  let count = 0
  for (const [rest, when] of seen) {
    const isAt = new Set(when)
    let frames = ''
    for (let i = 0; i < pictures.length; i += 1) {
      if (i === 0 || isAt.has(i) !== isAt.has(i - 1)) frames += `${at(i)}{visibility:${isAt.has(i) ? 'visible' : 'hidden'}}`
    }
    css += `@keyframes ${name}${count}{${frames}}`
    // Without motion the first picture stays.
    body += `<g class="${name}${isAt.has(0) ? ' s' : ''}" style="animation-name:${name}${count}">${rest}</g>`
    count += 1
  }

  return { css, body }
}

/** It walks from one end to the other and back, and does a trick at each. */
const idle = () => {
  const far = COLUMNS - 13.5
  const plans: Plan[] = []
  const then = (make: (since: number) => Plan) => {
    const last = plans[plans.length - 1]
    plans.push(make(last === undefined ? 0 : last.since + last.ticks))
  }
  const walk = (from: number, to: number) => then(since => ({ kind: 'walk', since, ticks: 42, from, to }))
  then(since => restAt(0, since, 18))
  walk(0, -far)
  then(since => trickAt(-far, since, 1))
  then(since => restAt(-far, since, 16))
  walk(-far, -far / 2)
  then(since => trickAt(-far / 2, since, 2))
  then(since => restAt(-far / 2, since, 14))
  walk(-far / 2, 0)
  const end = plans[plans.length - 1]!
  const ticks = end.since + end.ticks
  const planAt = (tick: number) => plans.find(one => tick < one.since + one.ticks) ?? end
  // Without its jelly, which takes many times the parts.
  const pictures = Array.from({ length: ticks * 2 }, (_, i) => shapesOf({ ...viewOfPlan(planAt(i / 2), i / 2), place: 0, sway: 0, stretch: 0 }, COLUMNS, ROWS))
  const film = filmOf(pictures, ticks * TICK, 'f')
  // Its way is not in the pictures: so it glides, however few they are.
  const way = Array.from({ length: ticks + 1 }, (_, tick) => tick)
    .filter(tick => tick === 0 || tick === ticks || (planAt(tick).kind === 'walk' && (tick - planAt(tick).since) % 2 === 0) || planAt(tick - 1) !== planAt(tick))
    .map(tick => `${Math.round((tick / ticks) * 100000) / 1000}%{transform:translateX(${n(placeAt(planAt(tick), tick) * X)}px)}`)
    .join('')

  return { css: `${film.css}@keyframes w{${way}}.w{animation:w ${ticks * TICK}s linear infinite}`, body: `<g class="w">${film.body}</g>` }
}

/** It sleeps in the middle: bubbles rise, fireflies drift, and now and then a star falls. */
const asleep = () => {
  const view: View = { ...STILL, place: -16.5, eyes: 'closed' }
  const flies = Array.from({ length: 6 }, (_, i) => {
    const x = 60 + i * 68
    const y = i === 2 || i === 3 ? 62 : 80 + ((i * 37) % 5) * 12

    return `<g class="d" style="animation-duration:${7 + ((i * 3) % 5)}s;animation-delay:-${i * 2.3}s"><g class="g" style="animation-duration:${3 + ((i * 7) % 4) * 0.6}s;animation-delay:-${i * 1.1}s"><circle cx="${x}" cy="${y}" r="10" fill="#d8f36a" opacity=".12"/><circle cx="${x}" cy="${y}" r="5.5" fill="#d8f36a" opacity=".3"/><rect x="${x - 2}" y="${y - 2}" width="4" height="4" fill="#f6ffc2"/></g></g>`
  }).join('')
  const bubbles = [0, 1, 2]
    .map(i => `<rect class="b" style="animation-delay:-${i * 1.9}s" x="252" y="112" width="11" height="11" rx="2" fill="none" stroke="${BUBBLE}" stroke-width="2"/>`)
    .join('')
  const css =
    '@keyframes d{0%{transform:translate(-14px,5px)}50%{transform:translate(6px,-7px)}100%{transform:translate(16px,4px)}}' +
    '.d{animation:d 8s ease-in-out infinite alternate}' +
    '@keyframes g{0%{opacity:.05}100%{opacity:1}}.g{animation:g 3s ease-in-out infinite alternate}' +
    '@keyframes b{0%{transform:translate(0,0);opacity:0}15%{opacity:1}50%{transform:translate(9px,-50px)}85%{opacity:1}100%{transform:translate(3px,-104px);opacity:0}}' +
    '.b{animation:b 5.7s linear infinite}' +
    '@keyframes t{0%,84%{transform:translate(0,0);opacity:0}86%{opacity:1}93%{opacity:1}96%,100%{transform:translate(-250px,62px);opacity:0}}' +
    '.t{opacity:0;animation:t 11s linear infinite}'
  const star = '<g class="t"><path d="M392 8L340 21L341 24z" fill="#cfe6ff" opacity=".7"/><path d="M338 16v14M331 23h14" stroke="#fffbe6" stroke-width="3"/></g>'

  return { css, body: star + pathsOf(shapesOf(view, COLUMNS, ROWS)).join('') + bubbles + flies }
}

/** It types at its desk. One screen for all there is to do: each other one would have to be sent to the phone anew. */
const busy = () => {
  const pictures = Array.from({ length: 26 }, (_, i) => shapesOf({ ...working(26 + i, 'code', false, 26 + i), place: -3 }, COLUMNS, ROWS))

  return filmOf(pictures, 26 * TICK, 'f')
}

const MADE = new Map<Mood, { css: string; body: string }>()

/** The drawing. With each `hops` it is another, which begins with a hop. */
export const phoneSvg = (mood: Mood, hops: number): string => {
  const { css, body } = MADE.get(mood) ?? { idle, asleep, working: busy }[mood]()
  MADE.set(mood, { css, body })
  const hop =
    hops === 0
      ? ''
      : `@keyframes h${hops}{0%,100%{transform:translateY(0)}20%{transform:translateY(-62px)}42%{transform:translateY(0)}60%{transform:translateY(-34px)}78%{transform:translateY(0)}89%{transform:translateY(-12px)}}.h{animation:h${hops} 1.3s ease-in-out 1}`

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${COLUMNS * X}" height="${ROWS * Y}" viewBox="0 0 ${COLUMNS * X} ${ROWS * Y}">` +
    `<style>${css}${hop}@media (prefers-reduced-motion:reduce){*{animation:none!important}.s{visibility:visible}}</style><g class="h">${body}</g></svg>`
  )
}

export const SAYS: Record<Mood, string> = { idle: 'Pixo walks about', asleep: 'Pixo is asleep', working: 'Pixo types at its desk' }
