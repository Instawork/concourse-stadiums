import * as T from 'three'
import { BAYS, Instances, Panels, boardFinish, displaced, mix, point, section, v } from './fabrication'
import { makePitch } from './pitch'

const chalk = '#ded8c4', ivory = '#e9e4d3', steel = '#b7b5a4', shadowSteel = '#77796c'
const vermilions = ['#d74328', '#cb3c23', '#e1482a', '#d03e26', '#bc3825', '#e05232', '#c53b24']
const tread = ['#af482f', '#a4412d', '#b3472e', '#a2422f']

type Kit = { skin: Panels; frames: Instances; detail: Instances }

const tiers = [
  { rows: 14, d: 1.0, h: 1.53, run: 0.86, rise: 0.465 },
  { rows: 12, d: 15.15, h: 9.18, run: 0.84, rise: 0.535 },
]

function mouldedChair() {
  const shell = new Panels()
  // A folded bucket, not a dot painted on a terrace: lips and side returns catch
  // the raking light at the scale of the press photograph.
  const profile = [
    [-0.285, 0.13, 0.239], [-0.25, 0.19, 0.275], [-0.025, 0.135, 0.29],
    [0.13, 0.17, 0.29], [0.19, 0.29, 0.28], [0.245, 0.565, 0.267], [0.29, 0.59, 0.246],
  ]
  const p = (side: number, j: number) => {
    const [z, y, halfWidth] = profile[j]
    return v(side * halfWidth, y, z)
  }
  for (let j = 0; j < profile.length - 1; j++) {
    shell.quad(p(-1, j), p(-1, j + 1), p(1, j + 1), p(1, j), j === 0 ? '#e5c4a9' : '#ffffff')
  }
  for (const side of [-1, 1]) {
    shell.quad(p(side, 1), p(side, 3), v(side * 0.287, 0.235, 0.11), v(side * 0.264, 0.221, -0.22), '#f3ddd0')
  }
  return shell.geometry()
}

function terraces(kit: Kit, seating: Instances) {
  const { skin, detail } = kit
  skin.shelf(0, BAYS, -0.4, 1.45, 0.98, 0.46, '#b8af98', '#ada58e')
  skin.ribbon(0, BAYS, 0.9, 0.63, 0.9, 1.48, '#c5c0ac')
  skin.ribbon(0, BAYS, 13, 7.61, 15.6, 7.61, '#cbbfac')
  skin.ribbon(0, BAYS, 15.58, 7.58, 15.58, 9.10, '#594d42')
  skin.shelf(0, BAYS, 14.76, 15.6, 9.17, 0.54, '#d4c9b4', '#b6ab98')
  skin.ribbon(0, BAYS, 25.2, 15.08, 26.0, 15.08, '#cabfa9')
  const boards = ['#c5c6b6', '#737e6e', '#bdbba9', '#959c87', '#c2b49d']
  for (let k = 0; k < BAYS; k++) {
    skin.ribbon(k + 0.02, k + 0.98, -0.46, 0.62, -0.43, 1.36, boards[Math.floor(k / 2) % boards.length])
    if (k % 5 === 2) {
      skin.ribbon(k + 0.22, k + 0.76, -0.47, 0.95, -0.47, 1.06, '#dfdbbf')
    }
  }

  for (let group = 0; group < BAYS / 2; group++) {
    const begin = group * 2, middle = begin + 1, aisle = 0.089
    for (let level = 0; level < 2; level++) {
      const { rows, d, h, run, rise } = tiers[level]
      const cut = level === 0 ? group % 3 !== 2 : group % 4 === 1
      const cutRow = level === 0 ? 9 : 6
      const cutEnd = level === 0 ? 14 : 10
      const portal = 0.22
      for (let row = 0; row < rows; row++) {
        const depth = d + row * run, y = h + row * rise
        const opening = cut && row >= cutRow && row < cutEnd
        const ranges = opening
          ? [[begin + aisle, middle - portal], [middle + portal, begin + 2 - aisle]]
          : [[begin + aisle, begin + 2 - aisle]]
        for (const [a, b] of ranges) {
          skin.ribbon(a, b, depth, y, depth + run, y, tread[(group * 3 + row) % tread.length])
          skin.ribbon(a, b, depth, y - rise, depth, y, '#853824')
          // Spacing follows each row's real length, including the corner fans.
          const arcLength = point(a, depth + run / 2, y).distanceTo(point(b, depth + run / 2, y))
          const n = Math.max(1, Math.floor(arcLength / 0.71))
          for (let i = 0; i < n; i++) {
            const t = mix(a, b, (i + 0.5) / n), s = section(t)
            const pos = point(t, depth + run * 0.54, y)
            const color = vermilions[(i * 11 + row * 17 + group * 5 + Math.floor(i / 4)) % vermilions.length]
            seating.box(pos, 1, s.lift * 0.97, s.spread * 0.94, Math.atan2(s.nx, s.nz), color)
          }
        }
        // The narrow pale stairways are actually half-steps between seat rows.
        const a = begin - aisle, b = begin + aisle, mid = depth + run / 2
        skin.ribbon(a, b, depth, y - rise / 2, mid, y - rise / 2, '#c4b397')
        skin.ribbon(a, b, mid, y, depth + run, y, '#d3c3a9')
        skin.ribbon(a, b, depth, y - rise, depth, y - rise / 2, '#ad9f89')
        skin.ribbon(a, b, mid, y - rise / 2, mid, y, '#b6a58e')
      }

      if (cut) {
        const front = d + cutRow * run, back = d + cutEnd * run
        const lo = h + (cutRow - 1) * rise, hi = h + (cutEnd - 1) * rise
        const a = middle - portal, b = middle + portal
        skin.ribbon(a, b, front, lo - 0.08, back + 0.06, lo - 0.08, '#594b3d')
        skin.ribbon(a, b, back, lo - 0.10, back, hi + 0.09, '#443e34')
        skin.shelf(a - 0.01, b + 0.01, back - 0.2, back + 0.24, hi + 0.17, 0.20, chalk, '#ae9f89')
        for (const edge of [a, b]) {
          skin.quad(point(edge, front, lo - 0.1), point(edge, back, lo - 0.1),
            point(edge, back, hi + 0.34), point(edge, front, lo + 0.35), '#c1af99')
          detail.beam(point(edge, front + 0.08, lo + 0.85), point(edge, back, hi + 0.85), 0.075, steel)
          for (const f of [0.05, 0.57, 0.97]) {
            detail.beam(point(edge, mix(front, back, f), mix(lo, hi, f) + 0.35),
              point(edge, mix(front, back, f), mix(lo, hi, f) + 0.87), 0.075, shadowSteel)
          }
        }
      }
    }
    // Occasional aisle stanchions and a rail on the balcony leading edge.
    const a = begin + aisle, b = begin + 2 - aisle
    detail.beam(point(a, 14.9, 9.86), point(middle, 14.9, 9.86), 0.09, chalk)
    detail.beam(point(middle, 14.9, 9.86), point(b, 14.9, 9.86), 0.09, chalk)
    for (const t of [a, begin + 0.55, middle, begin + 1.45, b]) {
      detail.beam(point(t, 14.9, 9.14), point(t, 14.9, 9.88), 0.075, shadowSteel)
    }
  }
}

function pier(skin: Panels, t: number) {
  // Board-formed, outward-raking blade piers. Each has a heel, a waist and a
  // corbel; the dark recessed wall is deliberately independent of the frame.
  const profile = [
    [0.33, 25.05, 1.00, 1.52], [1.32, 25.05, 0.90, 1.40],
    [5.10, 25.44, 0.64, 1.12], [11.7, 26.18, 0.68, 0.95],
    [14.75, 26.32, 0.88, 1.15], [15.40, 26.05, 0.91, 1.75],
  ]
  const rings = profile.map(([h, d, w, l]) =>
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => displaced(t, d, h, (x * w) / 2, (z * l) / 2)),
  )
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < 4; j++) {
    const k = (j + 1) % 4
    skin.quad(rings[i][j], rings[i + 1][j], rings[i + 1][k], rings[i][k], i === 0 ? '#c1bba8' : '#d8d1bc')
  }
}

function frontage(kit: Kit) {
  const { skin, frames, detail } = kit
  for (let i = 0; i < BAYS * 2; i++) {
    const a = point(i / 2, 27.1, 0.36), b = point((i + 1) / 2, 27.1, 0.36)
    skin.quad(a, b, v(0, 0.30, 0), v(0, 0.30, 0), '#888b73')
  }
  skin.ribbon(0, BAYS, 27.1, 0.36, 27.1, 0.025, '#b9b29f')
  skin.ribbon(0, BAYS, 22.8, 0.38, 27.1, 0.38, '#c9c4b1')
  skin.shelf(0, BAYS, 22.8, 25.2, 4.65, 0.49, '#c7c1ad', '#ccc5b3', '#898573')
  skin.shelf(0, BAYS, 23.2, 25.9, 11.58, 0.52, '#c7c1af', '#d6d0bc', '#8e8a77')
  skin.shelf(0, BAYS, 24.9, 26.92, 15.42, 0.55, '#e1dac6', '#d4ccb7', '#9d9884')
  skin.ribbon(0, BAYS, 25.58, 15.40, 25.58, 16.0, '#d5ccb7')
  skin.shelf(0, BAYS, 25.49, 25.95, 16.01, 0.16, ivory, '#c0b9a5')
  const walls = ['#515346', '#42483f', '#605e50', '#4f544a']
  const lobbies = new Set([4, 5, 12, 13, 24, 25, 40, 41, 48, 49, 60, 61])

  for (let k = 0; k < BAYS; k++) {
    pier(skin, k)
    const mid = k + 0.5, gate = k % 4 === 1
    skin.ribbon(k, k + 1, 23.0, 0.38, 23.0, 4.48, walls[(k * 5) % walls.length])
    skin.ribbon(k, k + 1, 23.62, 4.60, 23.62, 15.15, k % 3 === 0 ? '#67695c' : '#565c50')
    if (gate) {
      skin.ribbon(k + 0.16, k + 0.84, 23.04, 0.42, 23.04, 3.40, '#42473e')
      skin.shelf(k + 0.12, k + 0.88, 22.95, 24.35, 3.52, 0.22, '#b8b49f', '#b3aa96')
      // The entrance grilles sit well back from the colonnade.
      for (let i = 0; i < 12; i++) {
        const t = k + 0.19 + i * 0.056
        detail.beam(point(t, 23.12, 0.42), point(t, 23.12, 2.87), 0.065, '#a4a18c')
      }
      for (const y of [0.75, 2.42]) detail.beam(point(k + 0.17, 23.12, y), point(k + 0.83, 23.12, y), 0.085, '#a4a18c')
    } else {
      detail.beam(point(mid, 23.75, 0.40), point(mid, 23.75, 4.22), 0.25, '#a6a18c')
    }
    // The short unroofed ends have open braced galleries. Long grandstands
    // have deep horizontal brise-soleil; there is air between every blade.
    const open = (k >= 22 && k < 30) || (k >= 58 && k < 66)
    if (lobbies.has(k)) {
      // Glazed stair halls interrupt the louvred elevation in pairs. Individual
      // landings and switchbacks can be seen behind their bronze mullions.
      for (let j = 0; j < 11; j++) {
        const a = k + 0.07 + (0.86 * j) / 11, b = a + 0.86 / 11
        const y = 5.3 + (k % 2 === 0 ? j : 10 - j) * 0.42
        skin.shelf(a, b, 23.72, 25.02, y, 0.29, '#bdb6a0', '#b4aa94')
      }
      for (const t of [k + 0.18, k + 0.50, k + 0.82]) {
        detail.beam(point(t, 25.12, 4.65), point(t, 25.12, 11.15), 0.13, '#8e9584')
      }
      detail.beam(point(k + 0.08, 25.08, 6.05 + (k % 2) * 4.2),
        point(k + 0.92, 25.08, 6.05 + (1 - k % 2) * 4.2), 0.13, '#c7c7b2')
      if (k % 2 === 0) {
        skin.shelf(k + 0.10, k + 1.90, 23.5, 28.80, 4.14, 0.29, '#d8d1bc', '#b1aa94')
        for (let j = 0; j < 3; j++) {
          skin.shelf(k + 0.10, k + 1.90, 25.45, 28.92 - j * 0.56, 0.19 + j * 0.19, 0.19, '#c5c0ae', '#a8a38e')
        }
      }
    } else if (open) {
      for (const y of [5.12, 6.35, 8.67, 9.31, 12.15, 13.04]) {
        skin.shelf(k + 0.035, k + 0.965, 24.0, 25.5, y, 0.18, '#bfbba7', '#cfc8b3')
      }
      frames.beam(point(k + 0.08, 24.8, 5.05), point(k + 0.92, 25.55, 10.92), 0.19, '#bfbba8')
      frames.beam(point(k + 0.92, 24.8, 5.05), point(k + 0.08, 25.55, 10.92), 0.19, '#bfbba8')
    } else {
      for (let l = 0; l < 7; l++) {
        const y = 5.08 + l * 0.96
        skin.ribbon(k + 0.035, k + 0.965, 24.34, y + 0.16, 25.63, y, l % 3 === 0 ? '#c2c1ae' : '#c9c7b5')
        skin.ribbon(k + 0.035, k + 0.965, 25.63, y, 25.63, y - 0.14, '#d8d3c0')
      }
      for (const t of [k + 0.31, k + 0.69]) {
        detail.beam(point(t, 24.8, 4.71), point(t, 25.0, 11.32), 0.13, '#8e8f7e')
      }
    }
    // Y-shaped precast corbels under the top gallery.
    for (const d of [-0.43, 0.43]) {
      frames.beam(point(k, 26.19, 11.43), point(k + d, 25.96, 14.92), 0.35, '#d5ceb9', 0.46)
    }
    for (const y of [12.42, 13.00, 13.60]) {
      detail.beam(point(k + 0.07, 25.37, y), point(k + 0.93, 25.37, y), 0.13, '#bdbda9')
    }
  }
}

function canopy(kit: Kit, start: number, end: number, north: boolean) {
  const { skin, frames, detail } = kit
  const sheet = ['#e9e7dc', '#f0eee3', '#ece9de', '#f2efe5', '#e7e5d9']
  const roof = (t: number, inset: number, lift = 0) => {
    const taper = Math.sin(Math.min(1, (t - start) / 3, (end - t) / 3) * Math.PI / 2)
    const inner = (north ? 6.00 : 12.65) + (1 - taper) * 4.3
    const depth = mix(27.65, inner, inset)
    const camber = Math.sin(((t - start) / (end - start)) * Math.PI) * 0.78
    const standingSeam = Math.abs(Math.sin(t * Math.PI)) * (0.32 - inset * 0.12)
    const y = (north ? 17.68 : 17.38) + camber + inset * 1.85 + Math.sin(inset * Math.PI) * 0.30 + standingSeam
    return point(t, depth, y + lift)
  }
  for (let bay = start; bay < end; bay++) {
    for (let i = 0; i < 5; i++) {
      const a = bay + i / 5, b = bay + (i + 1) / 5
      for (let j = 0; j < 3; j++) {
        const c = j / 3, d = (j + 1) / 3
        skin.quad(roof(a, c), roof(b, c), roof(b, d), roof(a, d), sheet[(bay - start + (i === 2 ? 2 : 0) + (j === 0 ? 1 : 0)) % sheet.length])
        skin.quad(roof(a, d, -0.26), roof(b, d, -0.26), roof(b, c, -0.26), roof(a, c, -0.26), '#bcbba5')
      }
      for (const f of [0, 1]) {
        skin.quad(roof(a, f), roof(a, f, -0.28), roof(b, f, -0.28), roof(b, f), '#d9d3bf')
      }
      if (i !== 0) detail.beam(roof(a, 0.02, 0.038), roof(a, 0.986, 0.038), 0.072, '#c7c6b5')
    }
    for (const f of [0.0, 0.36, 0.70, 1]) {
      detail.beam(roof(bay, f, -0.34), roof(bay + 1, f, -0.34), 0.15, '#a6a690')
    }
    // A continuous witness line and miniature lights under the leading edge.
    frames.beam(roof(bay, 1, -0.18), roof(bay + 1, 1, -0.18), 0.17, '#e7e1ca')
    if (bay % 2 === 0) {
      const t = bay + 0.48, s = section(t)
      detail.box(roof(t, 0.994, -0.46), 1.04, 0.32, 0.34, Math.atan2(s.nx, s.nz), '#6f7466')
    }
  }
  for (const t of [start, end]) {
    for (let i = 0; i < 5; i++) {
      skin.quad(roof(t, i / 5, -0.29), roof(t, i / 5), roof(t, (i + 1) / 5), roof(t, (i + 1) / 5, -0.29), chalk)
    }
  }
  // Freestanding tapered Warren trusses above the sheets, with a backstay and
  // corbel below. The short cantilever thins to a pin at the pitch edge.
  for (let t = start; t <= end; t++) {
    const upper = (f: number) => roof(t, f, 0.29 + Math.pow(1 - f, 0.78) * (north ? 2.65 : 2.3))
    const lower = (f: number) => roof(t, f, 0.13)
    frames.beam(point(t, 25.87, 14.27), upper(0.10), 0.28, '#c8c6b3')
    frames.beam(point(t, 24.72, 15.28), roof(t, 0.50, -0.35), 0.23, '#b4b6a2')
    frames.beam(roof(t, 0.005, -0.30), upper(0.005), 0.19, ivory)
    for (let j = 0; j < 6; j++) {
      const a = j / 6, b = (j + 1) / 6, m = (a + b) / 2
      frames.beam(upper(a), upper(b), 0.18, '#d9d8c6')
      frames.beam(lower(a), lower(b), 0.13, '#b9bbaa')
      detail.beam(lower(a), upper(m), 0.11, '#b7baaa')
      detail.beam(upper(m), lower(b), 0.11, '#b7baaa')
    }
  }
}

function lightingTowers(kit: Kit) {
  const { frames, detail, skin } = kit
  for (const [index, t] of [20.75, 31.32, 56.74, 67.32].entries()) {
    const lo = 11.30, hi = index === 1 || index === 2 ? 29.8 : 28.1
    const joint = (f: number, side: number, rear: number) => displaced(t,
      mix(25.95, 23.25, f), mix(lo, hi, f), side * mix(0.84, 0.41, f), rear * mix(0.70, 0.28, f),
    )
    for (const along of [-1, 1]) for (const back of [-1, 1]) {
      frames.beam(joint(0, along, back), joint(1, along, back), 0.22, '#c9cbb9')
    }
    for (let j = 0; j < 5; j++) {
      const a = j / 5, b = (j + 1) / 5
      for (const side of [-1, 1]) {
        detail.beam(joint(a, -1, side), joint(b, 1, side), 0.105, '#a3a794')
        detail.beam(joint(a, 1, side), joint(b, -1, side), 0.105, '#a3a794')
        detail.beam(joint(a, side, -1), joint(b, side, 1), 0.105, '#b7bba7')
        detail.beam(joint(b, -1, side), joint(b, 1, side), 0.11, '#b0b39e')
      }
    }
    const s = section(t), yaw = Math.atan2(s.nx, s.nz)
    const p = (x: number, y: number, z: number) => displaced(t, 23.25, hi + y, x, z)
    frames.box(p(0, 0, 0), 5.8, 1.83, 0.35, yaw, '#717768')
    for (let x = 0; x < 6; x++) for (let y = 0; y < 2; y++) {
      detail.box(p((x - 2.5) * 0.89, (y - 0.5) * 0.86, -0.226), 0.73, 0.56, 0.13, yaw, '#e3e3cb')
    }
    for (const x of [-2.7, -1.35, 0, 1.35, 2.7]) {
      detail.beam(p(x, -0.94, 0.20), p(x, 0.94, 0.20), 0.12, '#a9ad98')
    }
    skin.quad(p(-3.00, 1.00, -0.55), p(3.00, 1.00, -0.55), p(3.00, 0.96, 0.26), p(-3.00, 0.96, 0.26), '#d2d3bf')
  }
}

function pressAndScoreboard({ skin, detail, frames }: Kit) {
  // The press gallery rides over just four bays of the tall grandstand.
  const a = 42.12, b = 46.08
  skin.shelf(a, b, 24.3, 28.38, 21.22, 0.34, '#d3ceba', '#9e9c89')
  skin.ribbon(a + 0.05, b - 0.05, 24.58, 21.18, 24.58, 23.29, '#54615b')
  skin.ribbon(a + 0.05, b - 0.05, 28.05, 21.18, 28.05, 23.29, '#c0bdab')
  for (let i = 0; i <= 12; i++) {
    const t = mix(a + 0.05, b - 0.05, i / 12)
    detail.beam(point(t, 24.48, 21.16), point(t, 24.48, 23.34), 0.13, '#b7bcab')
  }
  for (const t of [a + 0.05, b - 0.05]) {
    skin.quad(point(t, 24.58, 21.18), point(t, 28.05, 21.18), point(t, 28.05, 23.35), point(t, 24.58, 23.35), '#ccc9b8')
  }
  skin.shelf(a - 0.07, b + 0.07, 24.02, 28.52, 23.53, 0.26, '#e9e6d9', '#c8c8b7')

  const t = 62, s = section(t), yaw = Math.atan2(s.nx, s.nz)
  const p = (x: number, h: number, z: number) => displaced(t, 24.6, h, x, z)
  for (const x of [-3.6, 3.6]) {
    frames.beam(p(x, 15.45, 0.1), p(x, 20.48, 0.1), 0.26, '#aeb09d')
    frames.beam(p(x, 15.6, 1.2), p(x, 18.80, 0.1), 0.20, '#a0a38e')
  }
  frames.box(p(0, 19.75, 0), 11.45, 3.55 * s.lift, 0.60, yaw, '#414a40')
  const stencil = (x0: number, y0: number, x1: number, y1: number) => {
    skin.quad(p(x0, y0, -0.315), p(x1, y0, -0.315), p(x1, y1, -0.315), p(x0, y1, -0.315), '#d9d4ac')
  }
  for (const x of [-1.65, 1.65]) {
    stencil(x - 0.44, 19.0, x + 0.44, 19.16); stencil(x - 0.44, 20.40, x + 0.44, 20.56)
    stencil(x - 0.49, 19.17, x - 0.32, 20.38); stencil(x + 0.32, 19.17, x + 0.49, 20.38)
  }
  stencil(-0.09, 19.34, 0.09, 19.55); stencil(-0.09, 19.97, 0.09, 20.18)
  skin.quad(p(-5.91, 21.57, -0.68), p(5.91, 21.57, -0.68), p(5.91, 21.57, 0.45), p(-5.91, 21.57, 0.45), chalk)
}

function enamelPlates() {
  const c = document.createElement('canvas')
  c.width = 1024; c.height = 96
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#9b4635'; ctx.fillRect(0, 0, 1024, 96)
  ctx.fillStyle = '#ebe5d3'; ctx.font = 'bold 65px sans-serif'
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
  for (let i = 0; i < 8; i++) ctx.fillText(String(i + 1).padStart(2, '0'), (i + 0.5) * 128, 52)
  const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace
  const positions: number[] = [], uvs: number[] = [], indices: number[] = []
  for (let i = 0, k = 1.5; k < BAYS; k += 4, i++) {
    const j = i * 4
    for (const [x, h] of [[-1.10, 3.59], [1.10, 3.59], [1.10, 4.49], [-1.10, 4.49]]) {
      positions.push(...displaced(k, 25.24, h, x).toArray())
    }
    const a = (i % 8) / 8, b = a + 1 / 8
    uvs.push(a, 0, b, 0, b, 1, a, 1); indices.push(j, j + 1, j + 2, j, j + 2, j + 3)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2))
  g.setIndex(indices); g.computeVertexNormals()
  const m = new T.Mesh(g, new T.MeshStandardMaterial({ map, roughness: 1 }))
  m.receiveShadow = true
  return m
}

export function makeGround() {
  const group = new T.Group()
  const kit: Kit = { skin: new Panels(), frames: new Instances(), detail: new Instances() }
  const seats = new Instances()
  frontage(kit)
  terraces(kit, seats)
  canopy(kit, 32, 56, true)
  canopy(kit, -2, 18, false)
  lightingTowers(kit)
  pressAndScoreboard(kit)
  group.add(makePitch(kit.detail, kit.skin), enamelPlates())

  const painted = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, side: T.DoubleSide })
  const board = painted.clone(); board.map = boardFinish()
  const metal = new T.MeshStandardMaterial({ roughness: 0.84 })
  const box = new T.BoxGeometry()
  const chairs = seats.assemble(mouldedChair(), painted)
  const shell = kit.skin.mesh(board)
  chairs.name = 'seats'; shell.name = 'shell'
  group.add(shell, kit.frames.assemble(box, metal, true), kit.detail.assemble(box, metal), chairs)
  return group
}
