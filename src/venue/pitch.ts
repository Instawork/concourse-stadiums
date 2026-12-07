import * as T from 'three'
import { Instances, Panels, v } from './fabrication'

const LENGTH = 111.2, WIDTH = 73.2, LEVEL = 0.53

// Print the turf and its regulation markings in one texture. The little
// variations are seeded: the poster and the rotating model are the same object.
function pitchPrint() {
  const c = document.createElement('canvas')
  c.width = 1344; c.height = 880
  const g = c.getContext('2d')!
  const pixels = g.createImageData(c.width, c.height)
  let seed = 0x107169
  for (let j = 0; j < c.height; j++) {
    const z = (j / c.height - 0.5) * WIDTH
    const crosscut = Math.floor((z + 34) / 6.8) % 2 === 0 ? 1.7 : 0
    const tuft = Math.sin(j * 0.009)
    for (let i = 0; i < c.width; i++) {
      const x = (i / c.width - 0.5) * LENGTH, k = (j * c.width + i) * 4
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      const grain = ((seed >>> 24) / 255 - 0.5) * 9
      const nap = Math.sin(i * 0.10 + tuft) * 0.85 + Math.sin(x * 0.47 + z * 0.37) * 0.65
      const stripe = Math.floor((x + 52.5) / (105 / 16)) % 2 === 0 ? 1 : 0
      const surround = Math.abs(x) > 52.75 || Math.abs(z) > 34.25
      const variation = grain + nap + (surround ? -8 : stripe * 11.5 + crosscut)
      pixels.data[k] = 97 + variation
      pixels.data[k + 1] = 125 + variation
      pixels.data[k + 2] = 85 + variation * 0.82
      pixels.data[k + 3] = 255
    }
  }
  g.putImageData(pixels, 0, 0)
  g.translate(c.width / 2, c.height / 2)
  g.scale(c.width / LENGTH, c.height / WIDTH)
  g.strokeStyle = '#e6e5cb'; g.fillStyle = '#e6e5cb'; g.lineWidth = 0.25
  const line = (x1: number, y1: number, x2: number, y2: number) => {
    g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke()
  }
  const arc = (x: number, y: number, r: number, a: number, b: number) => {
    g.beginPath(); g.arc(x, y, r, a, b); g.stroke()
  }
  const dot = (x: number, z: number) => {
    g.beginPath(); g.arc(x, z, 0.27, 0, Math.PI * 2); g.fill()
  }
  g.strokeRect(-52.5, -34, 105, 68); line(0, -34, 0, 34)
  arc(0, 0, 9.15, 0, Math.PI * 2); dot(0, 0)
  for (const sign of [-1, 1]) {
    g.save(); g.scale(sign, 1)
    g.strokeRect(36, -20.16, 16.5, 40.32)
    g.strokeRect(47, -9.16, 5.5, 18.32)
    const angle = Math.acos(5.5 / 9.15)
    arc(41.5, 0, 9.15, Math.PI - angle, Math.PI + angle)
    arc(52.5, -34, 1, Math.PI / 2, Math.PI)
    arc(52.5, 34, 1, Math.PI, 1.5 * Math.PI)
    dot(41.5, 0); g.restore()
  }
  const texture = new T.CanvasTexture(c)
  texture.colorSpace = T.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

export function makePitch(bars: Instances, panels: Panels) {
  const group = new T.Group()
  const turf = new T.Mesh(
    new T.PlaneGeometry(LENGTH, WIDTH),
    new T.MeshStandardMaterial({ map: pitchPrint(), roughness: 1 }),
  )
  turf.rotation.x = -Math.PI / 2; turf.position.y = LEVEL; turf.receiveShadow = true
  turf.name = 'turf'
  group.add(turf)

  const net: number[] = []
  const thread = (a: T.Vector3, b: T.Vector3) => net.push(...a.toArray(), ...b.toArray())
  for (const side of [-1, 1]) {
    const gx = side * 52.5, rear = gx + side * 2, upper = LEVEL + 2.44
    const p = (x: number, y: number, z: number) => v(x, y, z)
    for (const z of [-3.66, 3.66]) {
      bars.beam(p(gx, LEVEL, z), p(gx, upper, z), 0.17, '#f2eee0')
      bars.beam(p(gx, upper, z), p(rear, upper - 0.5, z), 0.10, '#d7d4be')
      bars.beam(p(rear, upper - 0.5, z), p(rear, LEVEL, z), 0.09, '#c6c4af')
      for (let i = 1; i < 6; i++) {
        const u = i / 6
        thread(p(gx, LEVEL + u * 2.44, z), p(rear, LEVEL + u * 1.94, z))
      }
    }
    bars.beam(p(gx, upper, -3.72), p(gx, upper, 3.72), 0.17, '#f2eee0')
    bars.beam(p(rear, upper - 0.5, -3.68), p(rear, upper - 0.5, 3.68), 0.08, '#d1d1b9')
    for (let i = 0; i <= 16; i++) {
      const z = -3.66 + (7.32 * i) / 16
      thread(p(gx, upper, z), p(rear, upper - 0.5, z))
      thread(p(rear, upper - 0.5, z), p(rear, LEVEL, z))
    }
    for (let i = 1; i <= 5; i++) {
      const y = LEVEL + (1.94 * i) / 6
      thread(p(rear, y, -3.66), p(rear, y, 3.66))
    }
    for (const z of [-34, 34]) {
      bars.beam(v(gx, LEVEL, z), v(gx, LEVEL + 1.4, z), 0.075, '#e8dcb9')
      panels.quad(v(gx, LEVEL + 1.40, z), v(gx + 0.6, LEVEL + 1.33, z + 0.04),
        v(gx + 0.53, LEVEL + 1.12, z + 0.08), v(gx, LEVEL + 1.13, z), '#dca449')
    }
  }
  const netting = new T.BufferGeometry()
  netting.setAttribute('position', new T.Float32BufferAttribute(net, 3))
  const nets = new T.LineSegments(netting, new T.LineBasicMaterial({
    color: '#eae6d8', transparent: true, opacity: 0.32, depthWrite: false,
  }))
  group.add(nets)

  // Two little technical areas with a graphite folding bench and a light hood.
  for (const x of [-9.2, 9.2]) {
    bars.box(v(x, 0.95, 37.2), 8.2, 0.26, 0.75, 0, '#574b40')
    bars.box(v(x, 2.15, 37.4), 8.6, 0.16, 1.2, 0, '#c4bca7')
    for (const dx of [-3.85, 0, 3.85]) {
      bars.beam(v(x + dx, 0.55, 37.75), v(x + dx, 2.14, 37.75), 0.12, '#a59f89')
    }
  }
  return group
}
