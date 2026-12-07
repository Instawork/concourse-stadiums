import * as T from 'three'
import { BAYS, displaced, point, section } from './fabrication'
import { makeGround } from './ground'
import { contactShadow } from './renderer'
import { beats, clamp01, ramp, smooth, type Beats } from './script'

// ---------------------------------------------------------------- direction

// `s` slides the subject across the frame, away from the chapter's copy.
type Shot = { p: number; az: number; el: number; r: number; x: number; y: number; z: number; fov: number; s: number }

// The camera makes one unbroken orbit of the ground over the match day.
const shots: Shot[] = [
  { p: 0.00, az: 0.42, el: 0.30, r: 330, x: 0, y: 8, z: 0, fov: 24, s: 0.06 },
  { p: 0.10, az: 0.95, el: 0.52, r: 290, x: 0, y: 2, z: 0, fov: 27, s: 0.1 },
  { p: 0.21, az: 1.62, el: 0.80, r: 255, x: 0, y: 0, z: 0, fov: 30, s: 0.19 },
  { p: 0.33, az: 2.35, el: 0.50, r: 290, x: 0, y: 0, z: 10, fov: 30, s: -0.23 },
  { p: 0.45, az: 3.0, el: 0.42, r: 265, x: 0, y: 0, z: 14, fov: 31, s: -0.22 },
  { p: 0.555, az: 4.66, el: 0.31, r: 80, x: -6, y: 2, z: 0, fov: 42, s: 0.04 },
  { p: 0.63, az: 5.25, el: 0.50, r: 150, x: 0, y: 2, z: 0, fov: 34, s: 0.02 },
  { p: 0.72, az: 5.75, el: 1.22, r: 300, x: 0, y: 0, z: 0, fov: 30, s: -0.19 },
  { p: 0.79, az: 6.05, el: 1.05, r: 290, x: 0, y: 0, z: 0, fov: 30, s: -0.15 },
  { p: 0.88, az: 6.75, el: 0.55, r: 275, x: 0, y: 2, z: 0, fov: 30, s: 0.19 },
  { p: 1.00, az: 7.45, el: 0.98, r: 540, x: 0, y: 0, z: 0, fov: 24, s: 0 },
]
const channels = ['az', 'el', 'r', 'x', 'y', 'z', 'fov', 's'] as const

function shotAt(p: number, out: Record<(typeof channels)[number], number>) {
  let i = 0
  while (i < shots.length - 2 && p > shots[i + 1].p) i++
  const a = shots[Math.max(0, i - 1)], b = shots[i], c = shots[i + 1], d = shots[Math.min(shots.length - 1, i + 2)]
  const raw = clamp01((p - b.p) / (c.p - b.p))
  // A part-eased segment lets the camera settle on each chapter without stalling.
  const t = raw + (smooth(raw) - raw) * 0.65
  const span = c.p - b.p
  for (const k of channels) {
    const m1 = ((c[k] - a[k]) / Math.max(1e-4, c.p - a.p)) * span
    const m2 = ((d[k] - b[k]) / Math.max(1e-4, d.p - b.p)) * span
    const t2 = t * t, t3 = t2 * t
    out[k] = (2 * t3 - 3 * t2 + 1) * b[k] + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * c[k] + (t3 - t2) * m2
  }
  return out
}

type Air = { p: number; top: string; low: string; hemi: number; sky: string; ground: string; sun: number; sunColor: string; bounce: number }

const airs: Air[] = [
  { p: 0.00, top: '#0f1916', low: '#33403b', hemi: 0.62, sky: '#9db0c2', ground: '#30352f', sun: 0.55, sunColor: '#ffc6a4', bounce: 0.12 },
  { p: 0.09, top: '#25332f', low: '#d9946f', hemi: 0.95, sky: '#dccabc', ground: '#6b6357', sun: 1.35, sunColor: '#ffc39b', bounce: 0.22 },
  { p: 0.19, top: '#dfe3d6', low: '#f6f4ec', hemi: 1.55, sky: '#fffcf4', ground: '#ada799', sun: 2.39, sunColor: '#fff6e8', bounce: 0.36 },
  { p: 0.40, top: '#ecd8b6', low: '#f7efdf', hemi: 1.42, sky: '#fff0da', ground: '#b09f89', sun: 2.25, sunColor: '#ffd8a6', bounce: 0.30 },
  { p: 0.49, top: '#2a3245', low: '#d4774f', hemi: 0.85, sky: '#c7a59d', ground: '#564b46', sun: 1.05, sunColor: '#ff9864', bounce: 0.2 },
  { p: 0.565, top: '#080d0c', low: '#16221e', hemi: 0.30, sky: '#6f84a6', ground: '#161b19', sun: 0.10, sunColor: '#a8b6d3', bounce: 0.05 },
  { p: 0.86, top: '#080d0c', low: '#16221e', hemi: 0.30, sky: '#6f84a6', ground: '#161b19', sun: 0.10, sunColor: '#a8b6d3', bounce: 0.05 },
  { p: 0.95, top: '#050807', low: '#0c1411', hemi: 0.24, sky: '#5a6984', ground: '#101412', sun: 0.06, sunColor: '#a8b6d3', bounce: 0.04 },
  { p: 1.00, top: '#050807', low: '#0c1411', hemi: 0.24, sky: '#5a6984', ground: '#101412', sun: 0.06, sunColor: '#a8b6d3', bounce: 0.04 },
]

const ca = new T.Color(), cb = new T.Color()
function airAt(p: number) {
  let i = 0
  while (i < airs.length - 2 && p > airs[i + 1].p) i++
  const a = airs[i], b = airs[i + 1], t = smooth(clamp01((p - a.p) / (b.p - a.p)))
  const lerp = (x: number, y: number) => x + (y - x) * t
  const tint = (x: string, y: string, into: T.Color) => into.copy(ca.set(x)).lerp(cb.set(y), t)
  return { a, b, t, lerp, tint }
}

// ---------------------------------------------------------------- crowd

const shirts = ['#1f2a25', '#283846', '#ece5d2', '#43513f', '#6d2f2a', '#2c3e35', '#d9cfb6', '#3b3f46', '#8a8a76', '#203a33', '#efe9d8', '#5c6b52']
const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453
  return s - Math.floor(s)
}

function spectator() {
  const body = new T.BoxGeometry(0.44, 0.5, 0.30).translate(0, 0.42, 0.06)
  const head = new T.BoxGeometry(0.24, 0.24, 0.24).translate(0, 0.83, 0.04)
  const g = new T.BufferGeometry()
  const parts = [body, head].map(x => x.toNonIndexed())
  const merge = (name: 'position' | 'normal') => {
    const arrays = parts.map(x => x.getAttribute(name).array as Float32Array)
    const out = new Float32Array(arrays.reduce((n, a) => n + a.length, 0))
    let o = 0
    for (const a of arrays) { out.set(a, o); o += a.length }
    return new T.BufferAttribute(out, 3)
  }
  g.setAttribute('position', merge('position')); g.setAttribute('normal', merge('normal'))
  body.dispose(); head.dispose(); parts.forEach(x => x.dispose())
  return g
}

function makeCrowd(seats: T.InstancedMesh) {
  const n = seats.count, data = new Float32Array(n * 3), tints = new Float32Array(n * 3)
  const m = new T.Matrix4(), pos = new T.Vector3(), c = new T.Color()
  for (let i = 0; i < n; i++) {
    seats.getMatrixAt(i, m); pos.setFromMatrixPosition(m)
    const angle = Math.atan2(pos.z, pos.x)
    const lift = clamp01(pos.y / 16)
    const block = 0.5 + 0.5 * Math.sin(angle * 4 + 1.1)
    // Lower rows and the busiest blocks fill first; no two neighbours agree.
    data[i * 3] = 0.03 + 0.80 * clamp01(0.58 * hash(i) + 0.24 * lift + 0.18 * block)
    data[i * 3 + 1] = 0.02 + 0.82 * clamp01(0.72 * hash(i + 9.1) + 0.28 * (1 - block))
    data[i * 3 + 2] = angle
    c.set(shirts[Math.floor(hash(i + 3.3) * shirts.length)])
    tints.set([c.r, c.g, c.b], i * 3)
  }
  const geometry = spectator()
  geometry.setAttribute('aCrowd', new T.InstancedBufferAttribute(data, 3))
  const material = new T.MeshStandardMaterial({ roughness: 0.95 })
  const uniforms = { uFill: { value: 0 }, uLeave: { value: 0 }, uTime: { value: 0 }, uWave: { value: 0 } }
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec3 aCrowd;
        uniform float uFill, uLeave, uTime, uWave;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float seated = smoothstep(aCrowd.x, aCrowd.x + 0.045, uFill);
        float gone = smoothstep(aCrowd.y, aCrowd.y + 0.07, uLeave);
        float occ = seated * (1.0 - gone);
        // Overshoot while sitting down: the crowd lands with a little spring.
        float s = occ * (1.0 + sin(seated * 3.14159) * 0.55);
        float crest = pow(max(0.0, sin(aCrowd.z * 1.0 - uTime * 1.9)), 10.0) * uWave * occ;
        transformed.xz *= mix(0.4, 1.0, s);
        transformed.y *= s * (1.0 + crest * 0.55);
        transformed.y += crest * 0.45;`)
  }
  const mesh = new T.InstancedMesh(geometry, material, n)
  mesh.instanceMatrix = seats.instanceMatrix
  mesh.instanceColor = new T.InstancedBufferAttribute(tints, 3)
  mesh.boundingSphere = seats.boundingSphere
  mesh.frustumCulled = false
  mesh.receiveShadow = true
  return { mesh, uniforms }
}

// Spectators arriving and leaving on the concourse plaza, funnelled to gates.
function makeStreams(count: number) {
  const gates: { at: T.Vector3; out: T.Vector3; side: T.Vector3 }[] = []
  for (let k = 1; k < BAYS; k += 4) {
    const s = section(k + 0.5), at = point(k + 0.5, 27.4, 0)
    at.y = 0.55
    gates.push({ at, out: new T.Vector3(s.nx, 0, s.nz), side: new T.Vector3(s.nz, 0, -s.nx) })
  }
  const start = new Float32Array(count * 3), end = new Float32Array(count * 3)
  const exit = new Float32Array(count * 3), seed = new Float32Array(count * 4)
  const tints = new Float32Array(count * 3), c = new T.Color()
  for (let i = 0; i < count; i++) {
    const g = gates[i % gates.length]
    // Narrow streams that follow each approach path, like ants on a trail.
    const far = 14 + Math.pow(hash(i + 0.7), 0.85) * 92
    const lateral = (hash(i + 1.9) - 0.5) * (6 + far * 0.34)
    const a = g.at.clone().addScaledVector(g.out, far).addScaledVector(g.side, lateral)
    const e = g.at.clone().addScaledVector(g.out, far * 1.1).addScaledVector(g.side, lateral * 1.6)
    const lane = (hash(i + 4.2) - 0.5) * 3.2
    start.set([a.x, 0.55, a.z], i * 3)
    end.set([g.at.x + g.side.x * lane, 0.55, g.at.z + g.side.z * lane], i * 3)
    exit.set([e.x, 0.55, e.z], i * 3)
    seed.set([hash(i + 2.2), hash(i + 5.6), hash(i + 8.8), hash(i + 6.1)], i * 4)
    c.set(shirts[Math.floor(hash(i + 7.7) * shirts.length)])
    tints.set([c.r, c.g, c.b], i * 3)
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.BufferAttribute(end, 3))
  geometry.setAttribute('aStart', new T.BufferAttribute(start, 3))
  geometry.setAttribute('aExit', new T.BufferAttribute(exit, 3))
  geometry.setAttribute('aSeed', new T.BufferAttribute(seed, 4))
  geometry.setAttribute('aTint', new T.BufferAttribute(tints, 3))
  geometry.boundingSphere = new T.Sphere(new T.Vector3(), 260)
  const uniforms = {
    uIn: { value: 0 }, uOut: { value: 0 }, uTime: { value: 0 }, uScale: { value: 800 }, uLum: { value: 1 },
  }
  const material = new T.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: /* glsl */`
      attribute vec3 aStart; attribute vec3 aExit; attribute vec4 aSeed; attribute vec3 aTint;
      uniform float uIn, uOut, uTime, uScale;
      varying float vAlpha; varying vec3 vTint;
      void main() {
        float delay = aSeed.x * 0.55;
        float pin = clamp((uIn - delay) / 0.45, 0.0, 1.0);
        float pout = clamp((uOut - aSeed.y * 0.5) / 0.5, 0.0, 1.0);
        vec3 p;
        float alpha;
        if (pout > 0.0) {
          float e = 1.0 - pow(1.0 - pout, 2.0);
          p = mix(position, aExit, e);
          alpha = smoothstep(0.0, 0.04, pout) * (1.0 - smoothstep(0.75, 1.0, pout));
        } else {
          // Ease in from the far plaza, bunching up at the gate before entering.
          float e = 1.0 - pow(1.0 - pin, 1.6);
          p = mix(aStart, position, e);
          alpha = smoothstep(0.0, 0.05, pin) * (1.0 - smoothstep(0.93, 1.0, pin));
        }
        p.y += abs(sin(uTime * 9.0 + aSeed.z * 40.0)) * 0.22;
        vAlpha = alpha; vTint = aTint;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = alpha > 0.0 ? max(1.5, 1.05 * uScale / -mv.z) : 0.0;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform float uLum;
      varying float vAlpha; varying vec3 vTint;
      void main() {
        vec2 q = gl_PointCoord - 0.5;
        if (dot(q, q) > 0.25 || vAlpha <= 0.0) discard;
        gl_FragColor = vec4(vTint * uLum, vAlpha);
        #include <colorspace_fragment>
      }`,
  })
  const points = new T.Points(geometry, material)
  points.frustumCulled = false
  return { points, uniforms }
}

// The forecourt: an apron around the frontage and an approach path to each gate.
function makePlaza() {
  const size = 900, px = 1536, c = document.createElement('canvas')
  c.width = c.height = px
  const g = c.getContext('2d')!, k = px / size
  const at = (p: T.Vector3) => [px / 2 + p.x * k, px / 2 + p.z * k] as const
  const fade = g.createRadialGradient(px / 2, px / 2, 60 * k, px / 2, px / 2, 430 * k)
  fade.addColorStop(0, 'rgba(206,201,186,1)'); fade.addColorStop(0.45, 'rgba(206,201,186,.75)'); fade.addColorStop(1, 'rgba(206,201,186,0)')
  g.fillStyle = fade; g.fillRect(0, 0, px, px)
  g.lineCap = 'round'; g.lineJoin = 'round'
  g.strokeStyle = 'rgba(238,234,222,.9)'
  for (let i = 0; i < 4; i++) {
    g.lineWidth = (34 - i * 7) * k
    g.beginPath()
    for (let t = 0; t <= BAYS; t += 0.5) {
      const [x, y] = at(point(t, 34 + i * 2, 0))
      if (t === 0) g.moveTo(x, y); else g.lineTo(x, y)
    }
    g.closePath(); g.stroke()
  }
  for (let t = 1.5; t < BAYS; t += 4) {
    const s = section(t), from = point(t, 30, 0)
    const to = from.clone().add(new T.Vector3(s.nx, 0, s.nz).multiplyScalar(150))
    const [x0, y0] = at(from), [x1, y1] = at(to)
    const line = g.createLinearGradient(x0, y0, x1, y1)
    line.addColorStop(0, 'rgba(240,236,224,.95)'); line.addColorStop(1, 'rgba(240,236,224,0)')
    g.strokeStyle = line; g.lineWidth = 9 * k
    g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke()
  }
  const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 4
  const mesh = new T.Mesh(new T.PlaneGeometry(size, size).rotateX(-Math.PI / 2),
    new T.MeshStandardMaterial({ map, transparent: true, depthWrite: false, roughness: 1 }))
  mesh.position.y = -0.14; mesh.receiveShadow = true; mesh.renderOrder = -3
  return mesh
}

// ---------------------------------------------------------------- floodlights

function glowTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')!, r = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  r.addColorStop(0, 'rgba(255,252,236,1)'); r.addColorStop(0.18, 'rgba(255,240,205,0.7)')
  r.addColorStop(0.5, 'rgba(255,214,160,0.14)'); r.addColorStop(1, 'rgba(255,214,160,0)')
  g.fillStyle = r; g.fillRect(0, 0, 128, 128)
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace
  return t
}

function makeFloodlights(scene: T.Scene) {
  const glow = glowTexture()
  return [20.75, 31.32, 56.74, 67.32].map((t, index) => {
    const hi = index === 1 || index === 2 ? 29.8 : 28.1
    const lamp = displaced(t, 22.6, hi)
    const aim = new T.Vector3(-lamp.x * 0.12, 0.5, -lamp.z * 0.12)
    const spot = new T.SpotLight('#fff3dc', 0, 0, 0.78, 0.65, 0)
    spot.position.copy(lamp); spot.target.position.copy(aim)
    const sprite = new T.Sprite(new T.SpriteMaterial({
      map: glow, color: '#fff4dc', transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0,
    }))
    sprite.position.copy(lamp); sprite.scale.setScalar(22)

    const length = lamp.distanceTo(aim)
    const geometry = new T.CylinderGeometry(2.6, 34, length, 40, 1, true).translate(0, -length / 2, 0)
    const uniforms = { uOn: { value: 0 } }
    const cone = new T.Mesh(geometry, new T.ShaderMaterial({
      uniforms, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide,
      vertexShader: /* glsl */`
        varying float vY; varying float vRim;
        void main() {
          vY = uv.y;
          vec4 world = modelMatrix * vec4(position, 1.0);
          vec3 n = normalize(mat3(modelMatrix) * normal);
          vRim = abs(dot(n, normalize(cameraPosition - world.xyz)));
          gl_Position = projectionMatrix * viewMatrix * world;
        }`,
      fragmentShader: /* glsl */`
        uniform float uOn;
        varying float vY; varying float vRim;
        void main() {
          float a = pow(vY, 1.6) * pow(vRim, 2.0) * uOn * 0.24;
          gl_FragColor = vec4(1.0, 0.95, 0.84, a);
        }`,
    }))
    cone.position.copy(lamp)
    cone.quaternion.setFromUnitVectors(new T.Vector3(0, -1, 0), aim.clone().sub(lamp).normalize())
    cone.renderOrder = 4; sprite.renderOrder = 5
    scene.add(spot, spot.target, sprite, cone)
    return { spot, sprite, uniforms, index }
  })
}

// ---------------------------------------------------------------- crew

function meeple() {
  const s = new T.Shape()
  s.moveTo(-0.42, 0); s.lineTo(-0.11, 0)
  s.quadraticCurveTo(0, 0.3, 0.11, 0); s.lineTo(0.42, 0)
  s.quadraticCurveTo(0.3, 0.32, 0.25, 0.5)
  s.quadraticCurveTo(0.57, 0.57, 0.56, 0.67)
  s.quadraticCurveTo(0.53, 0.78, 0.2, 0.76)
  s.absarc(0, 0.92, 0.256, -0.675, Math.PI + 0.675, false)
  s.quadraticCurveTo(-0.53, 0.78, -0.56, 0.67)
  s.quadraticCurveTo(-0.57, 0.57, -0.25, 0.5)
  s.quadraticCurveTo(-0.3, 0.32, -0.42, 0)
  const g = new T.ExtrudeGeometry(s, {
    depth: 0.34, bevelEnabled: true, bevelThickness: 0.07, bevelSize: 0.05, bevelSegments: 2, curveSegments: 10,
  })
  g.translate(0, 0.05, -0.17).scale(2.5, 2.5, 2.5)
  return g
}

type Post = { at: T.Vector3; order: number; relieved: boolean }

function crewPosts() {
  const posts: Post[] = []
  const add = (at: T.Vector3, t: number) => posts.push({ at, order: ((t / BAYS) + 0.07) % 1, relieved: false })
  for (let k = 1; k < BAYS; k += 4) {
    const at = point(k + 0.5, 29.2, 0); at.y = 0.4; add(at, k + 0.5)
  }
  for (let k = 3; k < BAYS; k += 6) {
    const at = point(k, -1.9, 0); at.y = 0.55; add(at, k)
  }
  for (let group = 0; group < BAYS / 2; group += 3) {
    const middle = group * 2 + 1
    add(point(middle, 8.05, 5.3), middle)
  }
  posts.forEach((p, i) => { p.relieved = i % 3 === 1 })
  return posts
}

const bounceOut = (x: number) => {
  const n = 7.5625, d = 2.75
  if (x < 1 / d) return n * x * x
  if (x < 2 / d) return n * (x -= 1.5 / d) * x + 0.75
  if (x < 2.5 / d) return n * (x -= 2.25 / d) * x + 0.9375
  return n * (x -= 2.625 / d) * x + 0.984375
}

// ---------------------------------------------------------------- engine

export type AnchorKey = 'checkin' | 'gate' | 'access' | 'aisle' | 'relief' | 'handback'
export type Anchor = { el: HTMLElement; key: AnchorKey; from: number; to: number }

export type MatchDay = {
  resize(width: number, height: number, density: number): void
  setProgress(p: number): void
  setAnchors(list: Anchor[]): void
  setActive(on: boolean): void
  look(x: number, y: number): void
  drag(dx: number): void
  release(): void
  drop(clientX: number, clientY: number, rect: DOMRect): boolean
  dispose(): void
}

export function createMatchDay(canvas: HTMLCanvasElement, host: HTMLElement, options: { still?: boolean; light?: boolean } = {}): MatchDay {
  const opts: WebGLContextAttributes = { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'high-performance' }
  const context = canvas.getContext('webgl2', opts)
  if (!context) throw new Error('WebGL 2 unavailable')
  const renderer = new T.WebGLRenderer({ canvas, context, ...opts })
  renderer.setClearColor(0x000000, 0)
  renderer.outputColorSpace = T.SRGBColorSpace
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  renderer.shadowMap.autoUpdate = false

  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(30, 1, 2, 2400)
  const hemi = new T.HemisphereLight('#fffcf4', '#ada799', 1.55)
  const sun = new T.DirectionalLight('#fff6e8', 2.39)
  sun.position.set(-102, 137, 40)
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, { left: -102, right: 102, top: 100, bottom: -96, near: 45, far: 300 })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.bias = -0.00016; sun.shadow.normalBias = 0.05; sun.shadow.radius = 3.2
  const bounce = new T.DirectionalLight('#e9ede9', 0.36); bounce.position.set(75, 56, -72)
  scene.add(hemi, sun, sun.target, bounce, contactShadow())

  const ground = makeGround()
  scene.add(ground)
  const seats = ground.getObjectByName('seats') as T.InstancedMesh
  const crowd = makeCrowd(seats)
  scene.add(crowd.mesh)
  const streams = makeStreams(options.light ? 3600 : 9000)
  const plaza = makePlaza()
  const plazaTint = plaza.material as T.MeshStandardMaterial, dusk = new T.Color('#4a524c')
  scene.add(plaza)
  scene.add(streams.points)
  const floods = makeFloodlights(scene)
  renderer.shadowMap.needsUpdate = true

  const posts = crewPosts()
  const relief = posts.filter(p => p.relieved)
  const crewRoom = point(44, 40, 0); crewRoom.y = 0.4
  const piece = meeple()
  const staffMaterial = new T.MeshStandardMaterial({ color: '#f2673f', roughness: 0.5, emissive: '#f2673f', emissiveIntensity: 0.1 })
  const staff = new T.InstancedMesh(piece, staffMaterial, posts.length + relief.length)
  staff.frustumCulled = false; staff.castShadow = false
  const ringMaterial = new T.MeshBasicMaterial({ transparent: true, depthWrite: false, opacity: 0.85 })
  const rings = new T.InstancedMesh(new T.RingGeometry(1.5, 2.1, 40).rotateX(-Math.PI / 2), ringMaterial, posts.length)
  rings.frustumCulled = false
  const signal = new T.Color('#f2673f'), gap = new T.Color('#ffe08a')
  for (let i = 0; i < posts.length; i++) rings.setColorAt(i, signal)
  const dropped = new T.InstancedMesh(piece, staffMaterial, 48)
  dropped.frustumCulled = false; dropped.count = 0
  scene.add(staff, rings, dropped)

  const pickables = [ground.getObjectByName('shell'), ground.getObjectByName('turf')].filter(Boolean) as T.Object3D[]
  const floor = new T.Mesh(new T.CircleGeometry(400, 48).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ visible: false }))
  floor.position.y = 0.2
  scene.add(floor); pickables.push(floor)

  // ---------------------------------------------------------------- state
  let target = 0, shown = 0, active = true, raf = 0, last = performance.now(), time = 0
  let lookX = 0, lookY = 0, eyeX = 0, eyeY = 0, spin = 0, spinVelocity = 0, dragging = false
  let width = 1, height = 1, dirty = true
  const shot = { az: 0, el: 0, r: 0, x: 0, y: 0, z: 0, fov: 30, s: 0 }
  const focus = new T.Vector3(), dummy = new T.Object3D(), tmp = new T.Vector3()
  const top = new T.Color(), low = new T.Color()
  let lastSky = ''
  const bodies: { at: T.Vector3; y: number; vy: number; squash: number; sv: number; yaw: number }[] = []
  const lifted = (at: T.Vector3, y: number) => at.clone().setY(at.y + y)
  const spots: Record<AnchorKey, T.Vector3> = {
    checkin: lifted(crewRoom, 4),
    gate: lifted(point(45.5, 29.2, 0), 4.5),
    access: lifted(point(37.5, 29.2, 0), 4.5),
    aisle: lifted(point(25, 8.05, 5.3), 4),
    relief: lifted(relief[Math.min(2, relief.length - 1)].at, 4),
    handback: point(44, 12, 11),
  }
  let anchors: Anchor[] = []
  const projected = new T.Vector3()

  function placeAnchors(p: number) {
    for (const a of anchors) {
      const show = smooth(ramp(p, a.from, a.from + 0.03)) * (1 - smooth(ramp(p, a.to - 0.025, a.to)))
      projected.copy(spots[a.key]).project(camera)
      const visible = show > 0.001 && projected.z < 1 && Math.abs(projected.x) < 1.05 && Math.abs(projected.y) < 1.05
      a.el.style.setProperty('--show', visible ? show.toFixed(3) : '0')
      if (!visible) continue
      const x = (projected.x + 1) / 2 * width, y = (1 - projected.y) / 2 * height
      const edge = Math.min(130, width / 2)
      a.el.style.setProperty('--nudge', `${(Math.max(0, edge - x) - Math.max(0, x - (width - edge))).toFixed(0)}px`)
      a.el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`
    }
  }

  function placeStaff(b: Beats) {
    const yaw = Math.atan2(camera.position.x - focus.x, camera.position.z - focus.z)
    let j = 0
    const put = (at: T.Vector3, lift: number, squash: number, scale = 1) => {
      dummy.position.set(at.x, at.y + lift, at.z)
      dummy.rotation.set(0, yaw, 0)
      dummy.scale.set(scale * (1 + squash * 0.55), scale * (1 - squash), scale * (1 + squash * 0.55))
      dummy.updateMatrix(); staff.setMatrixAt(j++, dummy.matrix)
    }
    const hop = (from: T.Vector3, to: T.Vector3, u: number) => {
      const e = smooth(clamp01(u))
      tmp.lerpVectors(from, to, e)
      const arc = (10 + from.distanceTo(to) * 0.18) * 4 * e * (1 - e)
      return arc
    }
    posts.forEach(post => {
      const u = clamp01((b.crewIn - post.order * 0.62) / 0.38)
      const out = clamp01((b.crewOut - post.order * 0.5) / 0.5)
      const brk = post.relieved ? clamp01((b.relief - post.order * 0.3) / 0.35) : 0
      let scale = u > 0 ? 1 : 0
      if (out > 0) scale *= 1 - smooth(out)
      if (brk > 0 && brk < 1) {
        const arc = hop(post.at, crewRoom, brk)
        put(tmp, arc, 0, scale * (1 - smooth(ramp(brk, 0.75, 1))))
        return
      }
      if (brk >= 1) { put(post.at, 0, 0, 0); return }
      const h = 1 - bounceOut(u)
      const squash = h < 0.04 && u > 0.3 && u < 1 ? (0.04 - h) * 7 : 0
      put(post.at, h * 58, squash, scale)
    })
    relief.forEach(post => {
      const u = clamp01((b.relief - post.order * 0.3 - 0.4) / 0.5)
      const out = clamp01((b.crewOut - post.order * 0.5) / 0.5)
      if (u <= 0) { put(post.at, 0, 0, 0); return }
      const arc = hop(crewRoom, post.at, u)
      const land = ramp(u, 0.92, 1)
      put(tmp, arc, Math.sin(land * Math.PI) * 0.22, (1 - smooth(out)) * smooth(ramp(u, 0, 0.15)))
    })
    staff.instanceMatrix.needsUpdate = true

    const pulse = 0.5 + 0.5 * Math.sin(time * 5)
    posts.forEach((post, i) => {
      const u = clamp01((b.crewIn - post.order * 0.62) / 0.38)
      const out = clamp01((b.crewOut - post.order * 0.5) / 0.5)
      const leaving = post.relieved ? clamp01((b.relief - post.order * 0.3) / 0.35) : 0
      const back = post.relieved ? clamp01((b.relief - post.order * 0.3 - 0.4) / 0.5) : 0
      const open = leaving > 0.4 && back < 0.95
      let s = smooth(ramp(u, 0.75, 1)) * (1 - smooth(out))
      if (open) s *= 1.15 + pulse * 0.45
      dummy.position.set(post.at.x, post.at.y + 0.08, post.at.z)
      dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(Math.max(0.0001, s))
      dummy.updateMatrix(); rings.setMatrixAt(i, dummy.matrix)
      rings.setColorAt(i, open ? gap : signal)
    })
    rings.instanceMatrix.needsUpdate = true
    if (rings.instanceColor) rings.instanceColor.needsUpdate = true
  }

  function stepBodies(dt: number) {
    if (!bodies.length) return
    const yaw = Math.atan2(camera.position.x - focus.x, camera.position.z - focus.z)
    bodies.forEach((body, i) => {
      body.vy -= 190 * dt
      body.y += body.vy * dt
      if (body.y < 0) {
        body.y = 0
        if (Math.abs(body.vy) > 9) { body.sv -= body.vy * 0.03; body.vy = -body.vy * 0.46 } else body.vy = 0
      }
      // A damped spring for squash and stretch, kicked by every impact.
      body.sv += (-body.squash * 260 - body.sv * 14) * dt
      body.squash += body.sv * dt
      const q = Math.max(-0.4, Math.min(0.45, body.squash))
      dummy.position.set(body.at.x, body.at.y + body.y, body.at.z)
      dummy.rotation.set(0, yaw + body.yaw, 0)
      dummy.scale.set(1 + q * 0.6, 1 - q, 1 + q * 0.6)
      dummy.updateMatrix(); dropped.setMatrixAt(i, dummy.matrix)
    })
    dropped.count = bodies.length
    dropped.instanceMatrix.needsUpdate = true
  }

  function frame(now: number) {
    raf = requestAnimationFrame(frame)
    const dt = Math.min(0.05, (now - last) / 1000); last = now
    time += dt
    const k = 1 - Math.exp(-dt * (options.still ? 30 : 5.5))
    const settled = Math.abs(target - shown) < 0.00005
    shown = settled ? target : shown + (target - shown) * k
    eyeX += (lookX - eyeX) * (1 - Math.exp(-dt * 3)); eyeY += (lookY - eyeY) * (1 - Math.exp(-dt * 3))
    if (!dragging) {
      spin += spinVelocity * dt; spinVelocity *= Math.exp(-dt * 3.2)
      spin *= Math.exp(-dt * 0.55)
    }
    const p = shown, b = beats(p)

    // ------------------------------------------------ camera
    shotAt(options.still ? 0.21 : p, shot)
    const portrait = width / height
    const reach = portrait < 1.25 ? Math.min(2.3, 1.45 / portrait) : 1
    const az = shot.az + eyeX * 0.07 + spin, el = Math.max(0.08, Math.min(1.45, shot.el + eyeY * 0.04))
    focus.set(shot.x, shot.y, shot.z)
    const r = shot.r * reach
    camera.position.set(focus.x + r * Math.sin(az) * Math.cos(el), focus.y + r * Math.sin(el), focus.z + r * Math.cos(az) * Math.cos(el))
    camera.fov = shot.fov; camera.aspect = portrait; camera.near = Math.max(2, r * 0.05); camera.far = r * 4 + 600
    // Phones stack the copy below the model, so the subject rises instead.
    const offX = portrait < 0.9 ? 0 : -shot.s * width, offY = portrait < 0.9 ? 0.13 * height : 0
    camera.setViewOffset(width, height, offX, offY, width, height)
    camera.updateProjectionMatrix(); camera.lookAt(focus)

    // ------------------------------------------------ light
    const air = airAt(p)
    hemi.intensity = air.lerp(air.a.hemi, air.b.hemi)
    air.tint(air.a.sky, air.b.sky, hemi.color); air.tint(air.a.ground, air.b.ground, hemi.groundColor)
    sun.intensity = air.lerp(air.a.sun, air.b.sun); air.tint(air.a.sunColor, air.b.sunColor, sun.color)
    bounce.intensity = air.lerp(air.a.bounce, air.b.bounce)
    air.tint(air.a.top, air.b.top, top); air.tint(air.a.low, air.b.low, low)
    const sky = top.getHexString() + low.getHexString()
    if (sky !== lastSky) {
      lastSky = sky
      host.style.setProperty('--sky-top', `#${top.getHexString()}`)
      host.style.setProperty('--sky-low', `#${low.getHexString()}`)
    }
    const night = 1 - clamp01(sun.intensity / 2.39)
    for (const f of floods) {
      // Banks strike in turn and go out in turn; striking flickers like real lamps.
      const on = ramp(b.flood, f.index * 0.16, f.index * 0.16 + 0.5)
      const off = ramp(b.lightsOut, f.index * 0.2, f.index * 0.2 + 0.25)
      const flicker = on > 0 && on < 1 ? (Math.sin(time * 61 + f.index * 7) > 0.2 ? 1 : 0.35) : 1
      const level = on * (1 - off) * flicker
      f.spot.intensity = level * 4.2
      ;(f.sprite.material as T.SpriteMaterial).opacity = level * (0.55 + night * 0.45)
      f.sprite.scale.setScalar(18 + level * 10 + night * 8)
      f.uniforms.uOn.value = level * night
    }
    staffMaterial.emissiveIntensity = 0.1 + night * 0.55
    plazaTint.color.setRGB(1, 1, 1).lerp(dusk, night)
    ringMaterial.opacity = 0.7 + night * 0.25

    // ------------------------------------------------ people
    crowd.uniforms.uFill.value = b.fill
    crowd.uniforms.uLeave.value = b.leave
    crowd.uniforms.uWave.value = b.wave
    crowd.uniforms.uTime.value = time
    streams.uniforms.uIn.value = b.streamIn
    streams.uniforms.uOut.value = b.streamOut
    streams.uniforms.uTime.value = time
    streams.uniforms.uLum.value = 1 - night * 0.45
    streams.uniforms.uScale.value = renderer.domElement.height / (2 * Math.tan((camera.fov * Math.PI) / 360))
    placeStaff(b)
    stepBodies(dt)
    placeAnchors(p)

    if (dirty) {
      renderer.setSize(width, height, false); dirty = false
    }
    renderer.render(scene, camera)
  }

  const raycaster = new T.Raycaster(), ndc = new T.Vector2()
  raf = requestAnimationFrame(frame)

  return {
    resize(w, h, density) {
      width = Math.max(1, w); height = Math.max(1, h)
      renderer.setPixelRatio(density); dirty = true
    },
    setProgress(p) { target = clamp01(p) },
    setAnchors(list) { anchors = list },
    setActive(on) {
      if (on === active) return
      active = on
      if (on) { last = performance.now(); raf = requestAnimationFrame(frame) } else cancelAnimationFrame(raf)
    },
    look(x, y) { lookX = x; lookY = y },
    drag(dx) { dragging = true; spin += dx; spinVelocity = dx / 0.016 * 0.6 },
    release() { dragging = false },
    drop(clientX, clientY, rect) {
      ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1)
      raycaster.setFromCamera(ndc, camera)
      const hit = raycaster.intersectObjects(pickables, false)[0]
      if (!hit) return false
      if (bodies.length >= dropped.instanceMatrix.count) bodies.shift()
      bodies.push({ at: hit.point.clone(), y: 46, vy: -10, squash: 0, sv: 0, yaw: (Math.random() - 0.5) * 0.6 })
      return true
    },
    dispose() {
      cancelAnimationFrame(raf)
      const geometry = new Set<T.BufferGeometry>(), materials = new Set<T.Material>(), textures = new Set<T.Texture>()
      scene.traverse(object => {
        if (object instanceof T.Mesh || object instanceof T.Points || object instanceof T.LineSegments || object instanceof T.Sprite) {
          geometry.add(object.geometry)
          for (const m of Array.isArray(object.material) ? object.material : [object.material]) {
            materials.add(m)
            if ('map' in m && m.map instanceof T.Texture) textures.add(m.map)
          }
        }
      })
      geometry.forEach(g => g.dispose()); materials.forEach(m => m.dispose()); textures.forEach(t => t.dispose())
      sun.shadow.dispose(); renderer.dispose()
      if (!context.isContextLost()) renderer.forceContextLoss()
    },
  }
}
