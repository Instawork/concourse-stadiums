// The whole match day as a function of scroll. Text, clock and 3D all read
// from this one table, so a chapter can never drift from its scene.

export const clamp01 = (x: number) => Math.min(1, Math.max(0, x))
export const ramp = (p: number, a: number, b: number) => clamp01((p - a) / (b - a))
export const smooth = (x: number) => x * x * (3 - 2 * x)

export type ChapterId = 'open' | 'crew' | 'gates' | 'kickoff' | 'halftime' | 'fulltime' | 'close'

export const chapters: { id: ChapterId; from: number; to: number; tone: 'night' | 'day' }[] = [
  { id: 'open', from: 0, to: 0.12, tone: 'night' },
  { id: 'crew', from: 0.12, to: 0.30, tone: 'day' },
  { id: 'gates', from: 0.30, to: 0.48, tone: 'day' },
  { id: 'kickoff', from: 0.48, to: 0.64, tone: 'night' },
  { id: 'halftime', from: 0.64, to: 0.80, tone: 'night' },
  { id: 'fulltime', from: 0.80, to: 0.94, tone: 'night' },
  { id: 'close', from: 0.94, to: 1, tone: 'night' },
]

export function chapterAt(p: number) {
  return chapters.find(c => p < c.to) ?? chapters[chapters.length - 1]
}

export function beats(p: number) {
  const lightsOut = ramp(p, 0.855, 0.93)
  return {
    crewIn: ramp(p, 0.125, 0.27),
    streamIn: ramp(p, 0.30, 0.55),
    fill: ramp(p, 0.33, 0.585),
    flood: ramp(p, 0.495, 0.545),
    lightsOut,
    wave: Math.sin(Math.PI * ramp(p, 0.55, 0.65)),
    relief: ramp(p, 0.655, 0.79),
    leave: ramp(p, 0.80, 0.885),
    streamOut: ramp(p, 0.80, 0.93),
    crewOut: ramp(p, 0.90, 0.955),
  }
}
export type Beats = ReturnType<typeof beats>

// Minutes from kick-off. The break and the closeout are real time, not
// match time, which is why the clock keeps running after the whistle.
const minutes: [number, number][] = [
  [0, -300], [0.12, -240], [0.30, -90], [0.505, 0], [0.64, 45], [0.765, 60], [0.80, 105], [0.94, 195], [1, 210],
]

export function minutesAt(p: number) {
  for (let i = 1; i < minutes.length; i++) {
    const [p1, m1] = minutes[i], [p0, m0] = minutes[i - 1]
    if (p <= p1) return m0 + (m1 - m0) * ((p - p0) / (p1 - p0))
  }
  return minutes[minutes.length - 1][1]
}

const pad = (n: number) => String(n).padStart(2, '0')

export function clockAt(p: number) {
  const m = minutesAt(p)
  if (m < 0) {
    const left = Math.ceil(-m)
    return { phase: 'Before kick-off', reading: `T−${Math.floor(left / 60)}:${pad(left % 60)}` }
  }
  if (m <= 45) return { phase: 'First half', reading: `${pad(Math.floor(m))}′` }
  if (m < 60) return { phase: 'Half-time', reading: `HT ${pad(Math.floor(m - 45))}′` }
  if (m <= 105) return { phase: 'Second half', reading: `${pad(Math.floor(m - 15))}′` }
  const after = Math.floor(m - 105)
  return { phase: 'After the whistle', reading: `FT+${Math.floor(after / 60)}:${pad(after % 60)}` }
}
