// Position-based verlet: each lanyard is a pinned rope of light points that
// ends in a heavy two-point badge. Rope end, badge centre and badge foot are
// kept collinear, so the badge's rotation falls out of the simulation.

export type Layout = { width: number; height: number; badgeW: number; badgeH: number; anchors: number[]; ropes: number[] }

const LINKS = 9
const PER = LINKS + 3
const CLIP = 10

export class Lanyards {
  readonly count: number
  x: Float32Array; y: Float32Array; px: Float32Array; py: Float32Array; w: Float32Array
  private layout: Layout = { width: 1, height: 1, badgeW: 1, badgeH: 1, anchors: [], ropes: [] }
  private constraints: [number, number, number][] = []
  grabbed = -1
  private target = { x: 0, y: 0 }
  private time = 0

  constructor(count: number) {
    this.count = count
    const n = count * PER
    this.x = new Float32Array(n); this.y = new Float32Array(n)
    this.px = new Float32Array(n); this.py = new Float32Array(n)
    this.w = new Float32Array(n)
  }

  static readonly links = LINKS
  static readonly per = PER
  ropeEnd(b: number) { return b * PER + LINKS }
  centre(b: number) { return b * PER + LINKS + 1 }
  foot(b: number) { return b * PER + LINKS + 2 }

  setLayout(layout: Layout, drop = false) {
    this.layout = layout
    const half = layout.badgeH / 2
    this.constraints = []
    for (let b = 0; b < this.count; b++) {
      const o = b * PER, ax = layout.anchors[b], rope = layout.ropes[b], seg = rope / LINKS
      for (let i = 0; i < PER; i++) {
        let y: number
        // Dropping: the strap is bunched up against the rail and the badge falls.
        if (i <= LINKS) y = drop ? i * seg * 0.12 : i * seg
        else y = (drop ? rope * 0.1 : rope) + CLIP + half * (i - LINKS)
        const jitter = drop && i > 0 ? (b - 1) * 26 + i * (b % 2 ? 3 : -3) : 0
        this.x[o + i] = this.px[o + i] = ax + jitter
        this.y[o + i] = this.py[o + i] = y
        this.w[o + i] = i === 0 ? 0 : i > LINKS ? 0.22 : 1
      }
      for (let i = 0; i < LINKS; i++) this.constraints.push([o + i, o + i + 1, seg])
      this.constraints.push([o + LINKS, o + LINKS + 1, CLIP + half])
      this.constraints.push([o + LINKS + 1, o + LINKS + 2, half])
      this.constraints.push([o + LINKS, o + LINKS + 2, CLIP + half * 2])
    }
  }

  grab(b: number, x: number, y: number) { this.grabbed = b; this.target = { x, y } }
  drag(x: number, y: number) { this.target = { x, y } }
  release() { this.grabbed = -1 }

  kick(b: number, vx: number, vy: number) {
    for (const i of [this.centre(b), this.foot(b)]) { this.px[i] -= vx; this.py[i] -= vy }
  }

  // Returns the largest movement this step, so the caller can let it sleep.
  step(dt: number) {
    const { x, y, px, py, w } = this, L = this.layout
    this.time += dt
    let motion = 0
    const g = 2600 * dt * dt
    for (let b = 0; b < this.count; b++) {
      const sway = this.grabbed === -1 ? Math.sin(this.time * 0.8 + b * 2.1) * 14 * dt * dt : 0
      for (let k = 1; k < PER; k++) {
        const i = b * PER + k
        const vx = (x[i] - px[i]) * 0.988, vy = (y[i] - py[i]) * 0.988
        px[i] = x[i]; py[i] = y[i]
        x[i] += vx + (k > LINKS ? sway : 0); y[i] += vy + g
        motion = Math.max(motion, Math.abs(vx) + Math.abs(vy))
      }
    }
    const held = this.grabbed >= 0 ? this.centre(this.grabbed) : -1
    for (let iter = 0; iter < 14; iter++) {
      if (held >= 0) {
        x[held] += (this.target.x - x[held]) * 0.6; y[held] += (this.target.y - y[held]) * 0.6
      }
      for (const [a, c, rest] of this.constraints) {
        const dx = x[c] - x[a], dy = y[c] - y[a]
        const d = Math.hypot(dx, dy) || 1e-6
        const wa = a === held ? 0 : w[a], wc = c === held ? 0 : w[c]
        const sum = wa + wc
        if (sum === 0) continue
        const diff = (d - rest) / d / sum
        x[a] += dx * diff * wa; y[a] += dy * diff * wa
        x[c] -= dx * diff * wc; y[c] -= dy * diff * wc
      }
      // Badges shoulder each other aside rather than passing through.
      const reach = L.badgeW * 0.92
      if (L.width > L.badgeW * this.count * 1.05) for (let a = 0; a < this.count; a++) for (let c = a + 1; c < this.count; c++) {
        const i = this.centre(a), j = this.centre(c)
        const dx = x[j] - x[i], dy = y[j] - y[i], d = Math.hypot(dx, dy) || 1e-6
        if (d >= reach) continue
        const push = (reach - d) / d * 0.5
        for (const [p, s] of [[i, -1], [j, 1], [this.foot(a), -1], [this.foot(c), 1]] as const) {
          if (p === held) continue
          x[p] += dx * push * s * 0.5; y[p] += dy * push * s * 0.5
        }
      }
      const r = L.badgeW / 2
      for (let b = 0; b < this.count; b++) for (const i of [this.centre(b), this.foot(b)]) {
        if (x[i] < r) { const v = x[i] - px[i]; x[i] = r; px[i] = r + v * 0.45 }
        if (x[i] > L.width - r) { const v = x[i] - px[i]; x[i] = L.width - r; px[i] = L.width - r + v * 0.45 }
        if (y[i] > L.height - r * 0.6) { const v = y[i] - py[i]; y[i] = L.height - r * 0.6; py[i] = y[i] + v * 0.45 }
      }
    }
    return motion
  }
}
