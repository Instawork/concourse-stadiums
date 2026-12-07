import * as T from 'three'
import { BAYS, displaced, point } from './fabrication'
import { makeGround } from './ground'

const heading = 0.535, elevation = 0.565

// A transparent contact print, from the signed distance to the actual footprint.
// Contact occlusion, the side light's soft penumbra, and its widest bounce
// have different offsets and falloffs. No opaque studio floor is necessary.
export function contactShadow() {
  const c = document.createElement('canvas')
  c.width = 512; c.height = 416
  const ctx = c.getContext('2d')!, data = ctx.createImageData(c.width, c.height)
  const w = 224, h = 182
  const distance = (x: number, z: number) => {
    const dx = Math.abs(x) - 48, dz = Math.abs(z) - 27.5
    const edge = Math.hypot(Math.max(dx, 0), Math.max(dz, 0))
    const nz = edge > 0.001 ? Math.max(dz, 0) / edge : 0
    return edge + Math.min(Math.max(dx, dz), 0) - 10.6 - 26.3 * (0.84 + 0.16 * nz * nz)
  }
  for (let j = 0; j < c.height; j++) for (let i = 0; i < c.width; i++) {
    const x = (i / c.width - 0.5) * w, z = (j / c.height - 0.5) * h
    const tight = Math.max(0, distance(x - 0.18, z + 0.09))
    const side = Math.max(0, distance(x - 6.1, z + 2.8))
    const wide = Math.max(0, distance(x - 2.4, z + 1.3))
    const a = 0.29 * Math.exp(-tight / 2.15) + 0.15 * Math.exp(-((side / 4.9) ** 2))
      + 0.11 * Math.exp(-((wide / 8.0) ** 2))
    const k = (j * c.width + i) * 4
    data.data[k] = 77; data.data[k + 1] = 67; data.data[k + 2] = 52; data.data[k + 3] = 255 * a
  }
  ctx.putImageData(data, 0, 0)
  const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace
  const mesh = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({
    map, transparent: true, depthWrite: false, toneMapped: false,
  }))
  mesh.rotation.x = -Math.PI / 2; mesh.position.y = -0.07; mesh.renderOrder = -2
  return mesh
}

function envelope() {
  const pts: T.Vector3[] = []
  for (let k = 0; k < BAYS; k += 0.5) {
    pts.push(point(k, 27.1, 0.01), point(k, 26.15, 16.02))
    if (k <= 18 || k >= 70 || (k >= 32 && k <= 56)) pts.push(point(k, 27.7, 21.1))
  }
  for (const [t, hi] of [[20.75, 29.1], [31.32, 30.8], [56.74, 30.8], [67.32, 29.1]]) {
    pts.push(displaced(t, 23.25, hi, -3), displaced(t, 23.25, hi, 3))
  }
  return pts
}

export function createStadiumRenderer(canvas: HTMLCanvasElement) {
  const opts: WebGLContextAttributes = {
    alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'low-power',
  }
  const context = canvas.getContext('webgl2', opts)
  if (!context) throw new Error('WebGL 2 unavailable')
  const renderer = new T.WebGLRenderer({ canvas, context, ...opts })
  renderer.setClearColor(0x000000, 0)
  renderer.outputColorSpace = T.SRGBColorSpace
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  renderer.shadowMap.autoUpdate = false

  const scene = new T.Scene(), camera = new T.OrthographicCamera(-1, 1, 1, -1, 1, 550)
  scene.add(new T.HemisphereLight('#fffcf4', '#ada799', 1.55))
  const sun = new T.DirectionalLight('#fff6e8', 2.39)
  sun.position.set(-102, 137, 40); sun.target.position.set(0, 0, 0)
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, { left: -102, right: 102, top: 100, bottom: -96, near: 45, far: 300 })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.bias = -0.00016; sun.shadow.normalBias = 0.05; sun.shadow.radius = 3.2
  const bounce = new T.DirectionalLight('#e9ede9', 0.36); bounce.position.set(75, 56, -72)
  scene.add(sun, sun.target, bounce)

  scene.add(contactShadow(), makeGround())
  renderer.shadowMap.needsUpdate = true
  const bounds = envelope(), right = new T.Vector3(), up = new T.Vector3()
  const centre = new T.Vector3(), sight = new T.Vector3()
  let aspect = 33 / 20

  return {
    resize(width: number, height: number, density: number) {
      aspect = width / Math.max(1, height)
      renderer.setPixelRatio(density)
      renderer.setSize(width, height, false)
    },
    render(rotation: number) {
      const theta = heading + rotation, x = Math.sin(theta), z = Math.cos(theta)
      const sin = Math.sin(elevation), cos = Math.cos(elevation)
      right.set(z, 0, -x); up.set(-x * sin, cos, -z * sin); sight.set(x * cos, sin, z * cos)
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
      for (const p of bounds) {
        const px = right.dot(p), py = up.dot(p)
        x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py)
      }
      const tall = Math.max((y1 - y0) / 0.926, (x1 - x0) / (aspect * 0.943))
      centre.copy(right).multiplyScalar((x0 + x1) / 2 + 0.55).addScaledVector(up, (y0 + y1) / 2 - 0.75)
      camera.position.copy(centre).addScaledVector(sight, 275); camera.lookAt(centre)
      camera.top = tall / 2; camera.bottom = -tall / 2
      camera.left = -tall * aspect / 2; camera.right = -camera.left
      camera.updateProjectionMatrix()
      renderer.render(scene, camera)
    },
    dispose(releaseContext = false) {
      const geometry = new Set<T.BufferGeometry>(), materials = new Set<T.Material>(), textures = new Set<T.Texture>()
      scene.traverse((object) => {
        if (object instanceof T.Mesh || object instanceof T.LineSegments) {
          geometry.add(object.geometry)
          for (const m of Array.isArray(object.material) ? object.material : [object.material]) {
            materials.add(m)
            if ('map' in m && m.map instanceof T.Texture) textures.add(m.map)
          }
          if (object instanceof T.InstancedMesh) object.dispose()
        }
      })
      geometry.forEach(g => g.dispose()); materials.forEach(m => m.dispose()); textures.forEach(t => t.dispose())
      sun.shadow.dispose(); renderer.dispose()
      if (releaseContext && !context.isContextLost()) renderer.forceContextLoss()
    },
  }
}
