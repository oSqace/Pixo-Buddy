import type { ClientModule, ClientSurface } from 'claude-code'

import type { SliderProps } from '../types'
import { DARK, FUR } from './pixels'

const LEVELS = 10
const MARKS = Array.from({ length: LEVELS }, (_, i) => i + 1)
/** The track begins this far into the region and ends this far before its end: room for half a knob. */
const EDGE = 4
const GROOVE = '#8a8a8a'

type Slide = { props: SliderProps; isHeld: boolean; at: number; sent: number }

// One record per slider: the surface object stays the same across redraws.
const slides = new WeakMap<object, Slide>()

const between = (low: number, high: number, value: number) => Math.min(high, Math.max(low, value))

/** The level at a column of the region, with its fraction. */
export const levelAt = (x: number, columns: number) =>
  between(1, LEVELS, 1 + ((x - EDGE) / Math.max(1, columns - 2 * EDGE)) * (LEVELS - 1))

const wake = (surface: ClientSurface, props: SliderProps): Slide => {
  const slide: Slide = { props, isHeld: false, at: props.level, sent: props.level }
  let asked = 0
  surface.onPointer(event => {
    const { type, button } = event
    if (type === 'down' && button === 'left') slide.isHeld = true
    if (!slide.isHeld) return
    if (type === 'up' || (type === 'move' && button === undefined)) {
      slide.isHeld = false
    } else if (type === 'down' || type === 'move') {
      slide.at = levelAt(event.fine?.x ?? event.x + 0.5, slide.props.columns)
      const level = Math.round(slide.at)
      if (level !== slide.sent) {
        slide.sent = level
        surface.post({ bounce: level })
      }
    }
    // Let go, the knob snaps to its level.
    if (!slide.isHeld) slide.at = slide.sent
    asked += 1
    surface.setState(asked)
  })

  return slide
}

const Slider: ClientModule<SliderProps> = (props, surface) => {
  const slide = slides.get(surface) ?? wake(surface, props)
  slides.set(surface, slide)
  // Set by a command meanwhile: the knob goes there.
  if (!slide.isHeld && slide.props.level !== props.level) {
    slide.at = props.level
    slide.sent = props.level
  }
  slide.props = props

  const { Box, Text } = surface.elements
  const { columns, isTerminal } = props
  const way = columns - 2 * EDGE
  const level = Math.round(slide.at)
  const placeOf = (one: number) => EDGE + ((one - 1) / (LEVELS - 1)) * way
  const x = placeOf(slide.at)

  if (isTerminal) {
    const knob = Math.round(x)

    return (
      <Box width={columns} height={3}>
        <Box position="absolute" top={1} left={EDGE}>
          <Text color={FUR}>{'━'.repeat(Math.max(0, knob - EDGE))}●</Text>
          <Text dimColor>{'─'.repeat(Math.max(0, EDGE + way - knob))}</Text>
        </Box>
        {MARKS.map(one => (
          <Box position="absolute" top={2} left={Math.round(placeOf(one))}>
            <Text bold={one === level} dimColor={one !== level}>{`${one}`}</Text>
          </Box>
        ))}
      </Box>
    )
  }

  // The knob is a small Pixo: legs, tail, body, ears, eyes and nose, from its middle and the track's top.
  const knob: [number, number, number, number, string][] = [
    [-1.8, 1.9, 0.5, 0.5, '#6b5cb8'],
    [-0.9, 1.9, 0.5, 0.5, '#6b5cb8'],
    [0.4, 1.9, 0.5, 0.5, '#6b5cb8'],
    [1.3, 1.9, 0.5, 0.5, '#6b5cb8'],
    [2, 1.55, 0.65, 0.25, FUR],
    [2.5, 0.8, 0.5, 0.8, FUR],
    [-2.1, 0.7, 4.2, 1.3, FUR],
    [-2.1, 0.3, 0.6, 0.45, FUR],
    [-2.1, 0.5, 1.1, 0.25, FUR],
    [1.5, 0.3, 0.6, 0.45, FUR],
    [1, 0.5, 1.1, 0.25, FUR],
    [-1.3, 1, 0.55, 0.4, DARK],
    [0.75, 1, 0.55, 0.4, DARK],
    [-0.3, 1.4, 0.6, 0.18, '#f2a0b5'],
  ]

  return (
    <Box width={columns} height={4}>
      {/* All but clear, yet it takes the mouse everywhere on the slider. */}
      <Box position="absolute" left={0} top={0} width={columns} height={4} backgroundColor="#00000003" />
      <Box position="absolute" left={EDGE} top={2.4} width={way} height={0.3} backgroundColor={GROOVE} />
      <Box position="absolute" left={EDGE} top={2.4} width={Math.max(0.01, x - EDGE)} height={0.3} backgroundColor={FUR} />
      {knob.map(([left, top, w, tall, color]) => (
        <Box position="absolute" left={x + left} top={top} width={w} height={tall} backgroundColor={color} />
      ))}
      {MARKS.map(one => (
        <Box position="absolute" top={3} left={placeOf(one) - `${one}`.length / 2}>
          <Text bold={one === level} dimColor={one !== level}>{`${one}`}</Text>
        </Box>
      ))}
    </Box>
  )
}

export default Slider
