import * as T from 'three'
import { dice, texture } from './art'

// A clump has one irregular, softly shaded core under the individual leaves.
// Use the same silhouette by itself beyond the distance of the leaf sprays.
export function foliage() {
  const geometry = new T.IcosahedronGeometry(0.5, 2)
  const p = geometry.attributes.position
  const tint = []
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i)
    const k = 1 + 0.105 * Math.sin(x * 18 + y * 11) + 0.083 * Math.cos(z * 17 - y * 14)
    p.setXYZ(i, x * k, y * k, z * k)
    const light = 0.71 + 0.86 * y
    tint.push(light * (1 + 0.4 * y), light, light * (1 - 0.4 * y))
  }
  geometry.setAttribute('color', new T.Float32BufferAttribute(tint, 3))
  return geometry
}

// Indexed leaf ribbons arch out from a stem. Colour grades from a cool
// shadow at the fold to yellow-green at the sunlit tip.
export function spray(grass = false) {
  const rand = dice(grass ? 313 : 452)
  const pos: number[] = [],
    col: number[] = [],
    norm: number[] = [],
    triangles: number[] = []
  const leaf = [
    [0, 0, 0.41],
    [0.32, -0.91, 0.73],
    [0.32, 0.91, 0.87],
    [0.71, -0.78, 0.98],
    [0.71, 0.78, 1.17],
    [1, 0, 1.32],
  ]
  for (let j = 0; j < (grass ? 32 : 94); j++) {
    const a = j * 2.4,
      r = Math.sqrt(rand()),
      x = Math.sin(a) * r * (grass ? 0.32 : 0.422),
      z = Math.cos(a) * r * (grass ? 0.32 : 0.422)
    const y = grass ? 0 : (rand() - 0.38) * 0.84 * Math.sqrt(1 - r * r)
    const light = 0.62 + rand() * 0.55 + y * 0.61
    const l = grass ? 0.23 + rand() * 0.35 : 0.119 + rand() * 0.14,
      w = grass ? 0.023 + rand() * 0.035 : 0.038 + rand() * 0.047
    const angle = a + rand() * 1.7 - 0.85,
      dx = Math.sin(angle),
      dz = Math.cos(angle)
    const lift = grass ? 0.56 + rand() * 0.38 : rand() - 0.6
    const start = pos.length / 3
    for (const [u, across, k] of leaf) {
      const length = l * u * (grass ? 0.19 + u * 0.54 : 0.87)
      const arch = u * (1 - u) * (grass ? 1.2 : 0.59)
      pos.push(
        x + dx * length + dz * w * across,
        y + l * (u * lift + arch) + 0.25 * w * across,
        z + dz * length - dx * w * across,
      )
      col.push(light * k * (0.76 + 0.29 * u), light * k, light * k * (1.27 - 0.5 * u))
      const normal = new T.Vector3(
        dx * (1 - u) + dz * across * 0.24,
        0.54 + u,
        dz * (1 - u) - dx * across * 0.24,
      )
      norm.push(...normal.normalize().toArray())
    }
    for (const i of [0, 1, 2, 1, 3, 2, 3, 4, 2, 3, 5, 4]) triangles.push(start + i)
  }
  const geo = new T.BufferGeometry()
  for (const [name, data] of Object.entries({ position: pos, color: col, normal: norm }))
    geo.setAttribute(name, new T.Float32BufferAttribute(data, 3))
  geo.setIndex(triangles)
  return geo
}

export function blossom() {
  const pos: number[] = [],
    col: number[] = [],
    triangles: number[] = []
  // Spoon-shaped petals around a shallow cup, tilted towards the lane.
  for (let j = 0; j < 7; j++) {
    const a = (j * Math.PI * 2) / 7,
      x = Math.cos(a),
      y = Math.sin(a)
    const start = pos.length / 3
    for (const [u, v, z] of [
      [0.04, 0, 0],
      [0.28, -0.145, 0.036],
      [0.28, 0.145, 0.036],
      [0.447, -0.107, 0.093],
      [0.447, 0.107, 0.093],
      [0.49, 0, 0.086],
    ]) {
      pos.push(x * u - y * v, y * u + x * v, z + u * 0.045 * (j % 3))
      col.push(0.74 + u, 0.46 + u * 1.4, 0.45 + u * 1.55)
    }
    for (const i of [0, 1, 2, 1, 3, 2, 3, 4, 2, 3, 5, 4]) triangles.push(start + i)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(col, 3))
  geo.setIndex(triangles)
  geo.computeVertexNormals()
  return geo.rotateX(-0.87)
}

export function flagstones() {
  const map = texture(1024, (c) => {
    const r = dice(660)
    c.fillStyle = '#897e71'
    c.fillRect(0, 0, 1024, 1024)
    for (let j = 0; j < 14; j++) {
      const y = (j * 1024) / 14
      const cols = 8 + (j % 2),
        w = 1024 / cols
      for (let i = -1; i < cols; i++) {
        const x = (i + (j % 2) * 0.45) * w
        c.beginPath()
        c.moveTo(x + 2, y + 9)
        c.lineTo(x + 7 + r() * 8, y + 2)
        c.lineTo(x + w - 8, y + r() * 3)
        c.lineTo(x + w - 2, y + 7)
        c.lineTo(x + w - 1, y + 65 - r() * 6)
        c.lineTo(x + w - 6 - r() * 8, y + 71)
        c.lineTo(x + 10, y + 70)
        c.lineTo(x + 1, y + 65)
        c.closePath()
        c.fillStyle = ['#c9bba4', '#c5b7a7', '#b8ae9d', '#bbafa2', '#d2c0a7', '#c3b7a5'][Math.floor(r() * 6)]
        c.fill()
        c.save()
        c.clip()
        c.strokeStyle = '#77696b88'
        c.lineWidth = 7
        c.stroke()
        c.fillStyle = '#fff4d58a'
        c.fillRect(x, y + 3, w, 3)
        c.fillRect(x + 3, y, 3, 72)
        for (let k = 0; k < 100; k++) {
          c.fillStyle = k % 2 ? '#ffefd427' : '#72586914'
          c.beginPath()
          c.ellipse(x + r() * w, y + r() * 72, r() * 17, r() * 3.5, r() - 0.6, 0, 7)
          c.fill()
        }
        c.restore()
      }
    }
    const gradient = c.createLinearGradient(0, 0, 1024, 0)
    for (const p of [0, 1]) {
      gradient.addColorStop(p, '#51403290')
      gradient.addColorStop(0.15 + 0.7 * p, '#55333300')
    }
    c.fillStyle = gradient
    c.fillRect(0, 0, 1024, 1024)
    for (let i = 0; i < 210; i++) {
      const x = r() ** 3 * 211,
        y = r() * 1024
      c.fillStyle = ['#d57427', '#9b4a26', '#eead36', '#887638', '#7a612d'][i % 5]
      c.beginPath()
      c.ellipse(i % 2 ? x : 1024 - x, y, 4 + r() * 9, 2 + r() * 4, r() * 6, 0, 7)
      c.fill()
    }
  })
  map.repeat.y = 1 / 6
  return map
}

// Tiny pools of light near flowers, placed in the world so they pass behind
// walls and fade away in flight. The whole neighbourhood is one draw call.
const sunlight = new T.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: T.AdditiveBlending,
  uniforms: { time: { value: 0 } },
  vertexShader: `
    uniform float time;
    varying float brightness;
    varying vec3 tint;
    void main() {
      float phase = dot(position.xz,vec2(1.73,3.28));
      vec3 p = position + vec3(.36*sin(phase+time*.59), .21*cos(time*.81+phase), .24*cos(phase-time*.66));
      vec4 mv = modelViewMatrix * vec4(p,1.);
      gl_Position = projectionMatrix * mv;
      gl_PointSize = clamp(164./max(1., -mv.z), 3., 36.);
      float fade = smoothstep(1.,3.,-mv.z) * (1.-smoothstep(9.,24.,-mv.z));
      brightness = fade * (.47+.44*sin(time*1.6+phase));
      tint = sin(phase) > .75 ? vec3(.28,.72,1.) : vec3(1.,.78,.26);
    }`,
  fragmentShader: `
    varying float brightness;
    varying vec3 tint;
    void main() {
      float r = length(gl_PointCoord - .5);
      float halo = .38*exp(-r*r*23.) + 1.-smoothstep(.047,.12,r);
      gl_FragColor = vec4(tint, halo*brightness);
      #include <colorspace_fragment>
    }`,
})
sunlight.onBeforeRender = () => {
  sunlight.uniforms.time.value = performance.now() * 0.001
}

export function fireflies(plants: T.Matrix4[]) {
  const positions = []
  for (const m of plants) {
    const { x, y, z } = new T.Vector3().setFromMatrixPosition(m)
    const seed = Math.sin(x * 7.1 + z * 4.5)
    if (seed < 0.16) continue
    positions.push(x + seed * 0.39, y + 0.46 + 1.58 * seed ** 3, z)
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  const motes = new T.Points(geometry, sunlight)
  motes.raycast = () => {}
  return motes
}
