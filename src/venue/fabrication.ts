import * as T from 'three'

// One station is one structural bay. Straight stands and circular corner bays
// share the same stations at every radius, so aisles, joists and piers line up.
export const BAYS = 72
const A = 48, B = 27.5, R = 10.6
const counts = [16, 6, 8, 6, 16, 6, 8, 6]
export const v = (x: number, y: number, z: number) => new T.Vector3(x, y, z)
export const mod = (x: number, m: number) => ((x % m) + m) % m
export const mix = (a: number, b: number, t: number) => a + (b - a) * t

export function section(station: number) {
  let t = mod(station, BAYS), side = 0
  while (side < 7 && t >= counts[side]) t -= counts[side++]
  const u = t / counts[side], ang = u * Math.PI / 2
  const sn = Math.sin(ang), cs = Math.cos(ang)
  let x = 0, z = 0, nx = 0, nz = 0
  switch (side) {
    case 0: x = mix(-A, A, u); z = B; nz = 1; break
    case 1: x = A; z = B; nx = sn; nz = cs; break
    case 2: x = A; z = mix(B, -B, u); nx = 1; break
    case 3: x = A; z = -B; nx = cs; nz = -sn; break
    case 4: x = mix(A, -A, u); z = -B; nz = -1; break
    case 5: x = -A; z = -B; nx = -sn; nz = -cs; break
    case 6: x = -A; z = mix(-B, B, u); nx = -1; break
    default: x = -A; z = B; nx = -cs; nz = sn
  }
  // The deep north grandstand is higher than the two ends of the ground.
  const long = nz * nz
  const spread = 0.84 + 0.16 * long
  const lift = 0.79 + long * (nz < 0 ? 0.27 : 0.20)
  return { x, z, nx, nz, spread, lift }
}

export function point(t: number, depth: number, height: number) {
  const p = section(t), r = R + depth * p.spread
  return v(p.x + r * p.nx, height * p.lift, p.z + r * p.nz)
}

export function displaced(t: number, depth: number, height: number, along = 0, out = 0) {
  const p = point(t, depth, height), { nx, nz } = section(t)
  p.x += along * nz + out * nx
  p.z += -along * nx + out * nz
  return p
}

const colors = new Map<string, T.Color>()
function pigment(hex: string) {
  let c = colors.get(hex)
  if (!c) { c = new T.Color(hex); colors.set(hex, c) }
  return c
}

// Flat, indexed panels keep independent folded-paper/board faces, without a
// scene node or even a draw call for each of the thousands of little parts.
export class Panels {
  private positions: number[] = []
  private normals: number[] = []
  private colors: number[] = []
  private uvs: number[] = []
  private indices: number[] = []
  private normal = new T.Vector3()
  private edge = new T.Vector3()

  quad(a: T.Vector3, b: T.Vector3, c: T.Vector3, d: T.Vector3, hex: string) {
    const n = this.normal.subVectors(b, a).cross(this.edge.subVectors(d, a)).normalize()
    const color = pigment(hex), i = this.positions.length / 3
    const horizontal = Math.abs(n.y) >= Math.max(Math.abs(n.x), Math.abs(n.z))
    for (const p of [a, b, c, d]) {
      this.positions.push(p.x, p.y, p.z)
      this.normals.push(n.x, n.y, n.z)
      this.colors.push(color.r, color.g, color.b)
      this.uvs.push((horizontal || Math.abs(n.z) > Math.abs(n.x) ? p.x : p.z) / 5.2, (horizontal ? p.z : p.y) / 5.2)
    }
    this.indices.push(i, i + 1, i + 2, i, i + 2, i + 3)
  }

  ribbon(t0: number, t1: number, d0: number, h0: number, d1: number, h1: number, color: string) {
    const n = Math.max(1, Math.ceil((t1 - t0) * 2))
    for (let i = 0; i < n; i++) {
      const a = mix(t0, t1, i / n), b = mix(t0, t1, (i + 1) / n)
      this.quad(point(a, d0, h0), point(a, d1, h1), point(b, d1, h1), point(b, d0, h0), color)
    }
  }

  shelf(t0: number, t1: number, inside: number, outside: number, y: number, thickness: number, top: string, edge: string, soffit = edge) {
    this.ribbon(t0, t1, inside, y, outside, y, top)
    this.ribbon(t0, t1, outside, y, outside, y - thickness, edge)
    this.ribbon(t0, t1, outside, y - thickness, inside, y - thickness, soffit)
    this.ribbon(t0, t1, inside, y - thickness, inside, y, edge)
  }

  geometry() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3))
    g.setAttribute('normal', new T.Float32BufferAttribute(this.normals, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(this.uvs, 2))
    g.setIndex(this.indices)
    g.computeBoundingSphere()
    return g
  }

  mesh(material: T.Material, casts = true) {
    const m = new T.Mesh(this.geometry(), material)
    m.castShadow = casts; m.receiveShadow = true
    return m
  }
}

export function boardFinish() {
  const c = document.createElement('canvas')
  c.width = c.height = 192
  const ctx = c.getContext('2d')!, data = ctx.createImageData(192, 192)
  let state = 0x7f353b81
  for (let y = 0; y < 192; y++) for (let x = 0; x < 192; x++) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    const fibre = 1.7 * Math.sin(x * Math.PI / 24 + Math.sin(y * Math.PI / 24))
      + 1.4 * Math.cos(y * Math.PI / 16 + Math.cos(x * Math.PI / 48))
    const n = 249 + fibre + ((state >>> 24) / 255 - 0.5) * 11
    const i = (y * 192 + x) * 4
    data.data[i] = n; data.data[i + 1] = n; data.data[i + 2] = n - 0.75; data.data[i + 3] = 255
  }
  ctx.putImageData(data, 0, 0)
  const map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace; map.wrapS = map.wrapT = T.RepeatWrapping
  return map
}

const up = v(0, 1, 0)
export class Instances {
  private transforms: number[] = []
  private tints: number[] = []
  private object = new T.Object3D()
  private delta = new T.Vector3()
  private save(hex: string) {
    const c = pigment(hex)
    this.object.updateMatrix()
    this.transforms.push(...this.object.matrix.elements)
    this.tints.push(c.r, c.g, c.b)
  }

  box(pos: T.Vector3, width: number, height: number, depth: number, yaw: number, hex: string) {
    this.object.position.copy(pos)
    this.object.rotation.set(0, yaw, 0)
    this.object.scale.set(width, height, depth)
    this.save(hex)
  }

  beam(from: T.Vector3, to: T.Vector3, width: number, hex: string, thickness = width) {
    this.delta.subVectors(to, from)
    const length = this.delta.length()
    if (length < 0.001) return
    this.object.position.addVectors(from, to).multiplyScalar(0.5)
    this.object.quaternion.setFromUnitVectors(up, this.delta.multiplyScalar(1 / length))
    this.object.scale.set(width, length, thickness)
    this.save(hex)
  }

  assemble(geometry: T.BufferGeometry, material: T.Material, casts = false) {
    const n = this.tints.length / 3
    const m = new T.InstancedMesh(geometry, material, n)
    m.instanceMatrix.set(this.transforms)
    m.instanceColor = new T.InstancedBufferAttribute(new Float32Array(this.tints), 3)
    m.computeBoundingSphere()
    m.castShadow = casts; m.receiveShadow = true
    return m
  }
}
