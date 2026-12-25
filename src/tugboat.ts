import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { brushed } from './pigment'

const navy = '#203b54'
const rubber = '#202e3e'
const cream = '#fff0c1'
const brass = '#ffb330'
const glass = '#116383'
const red = '#f14a2a'
const wood = '#bd6836'

// Lathe the cross sections, then stretch the bow and turn its lip upwards.
// The flatter transom gives the little captain room to stand aft.
function shell(profile: [number, number][]) {
  const hull = new T.LatheGeometry(
    profile.map(([r, y]) => new T.Vector2(r, y)),
    48,
  )
  const pos = hull.getAttribute('position')
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      z = pos.getZ(i)
    const rise = 0.18 * Math.max(0, z) ** 4 + 0.055 * z ** 2
    pos.setXYZ(i, x * 1.13 * (1 - 0.15 * z), pos.getY(i) + rise, z * (1.86 + 0.1 * z))
  }
  hull.computeVertexNormals()
  return hull
}

export function tugboat(group: T.Group, paint: T.Material) {
  // Bake fittings into one vertex-coloured mesh. Keep the hull and roof
  // in a second batch so the player's colour stays live.
  const trim: T.BufferGeometry[] = [],
    enamel: T.BufferGeometry[] = []
  function part(g: T.BufferGeometry, colour: string, x = 0, y = 0, z = 0) {
    const geo = g.index ? g.toNonIndexed() : g
    geo.translate(x, y, z)
    if (colour === 'paint') {
      enamel.push(geo)
      return
    }
    const tint = new T.Color(colour)
    const colours = new T.BufferAttribute(new Float32Array(geo.getAttribute('position').count * 3), 3)
    for (let i = 0; i < colours.count; i++) colours.setXYZ(i, tint.r, tint.g, tint.b)
    geo.setAttribute('color', colours)
    trim.push(geo)
  }
  function block(
    colour: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    corner = 0.055,
  ) {
    part(new RoundedBoxGeometry(w, h, d, 2, corner), colour, x, y, z)
  }
  function drum(colour: string, x: number, y: number, z: number, radius: number, height: number) {
    part(new T.CylinderGeometry(radius, radius, height, 24), colour, x, y, z)
  }
  function ring(colour: string, x: number, y: number, z: number, r: number, tube: number, yaw = 0) {
    part(new T.TorusGeometry(r, tube, 10, 32).rotateY(yaw), colour, x, y, z)
  }

  part(
    shell([
      [0, -0.38],
      [0.62, -0.38],
      [0.77, -0.28],
      [0.89, 0.06],
    ]),
    navy,
  )
  part(
    shell([
      [0.89, 0.06],
      [0.96, 0.29],
      [1, 0.63],
      [1, 0.78],
    ]),
    'paint',
  )
  part(
    shell([
      [0.917, 0.13],
      [0.938, 0.196],
    ]),
    cream,
  )
  part(
    shell([
      [1, 0.57],
      [1.01, 0.59],
      [1.01, 0.71],
    ]),
    cream,
  )
  part(
    shell([
      [1, 0.69],
      [1.042, 0.714],
      [1.052, 0.77],
      [1.032, 0.823],
      [0.985, 0.84],
      [0.92, 0.802],
    ]),
    navy,
  )
  part(
    shell([
      [0.95, 0.803],
      [0.89, 0.81],
      [0.5, 0.81],
      [0, 0.81],
    ]),
    '#e39851',
  )

  // Curved cabin, deep window reveals, skylight glints and a rolled roof.
  block(cream, 0, 1.241, 0.63, 1.42, 0.922, 1.15, 0.18)
  block(wood, 0, 0.917, 0.63, 1.48, 0.175, 1.2, 0.08)
  block(navy, 0, 1.678, 0.63, 1.61, 0.126, 1.34)
  block('paint', 0, 1.772, 0.63, 1.7, 0.214, 1.43, 0.106)
  for (const s of [-1, 1]) {
    block(navy, s * 0.306, 1.351, 1.193, 0.53, 0.482, 0.098, 0.084)
    block(glass, s * 0.306, 1.351, 1.214, 0.443, 0.398, 0.094, 0.072)
    block('#75ccda', s * 0.306, 1.463, 1.257, 0.33, 0.058, 0.018)
    ring(brass, 0.717 * s, 1.339, 0.63, 0.236, 0.054, Math.PI / 2)
    part(new T.CylinderGeometry(0.227, 0.227, 0.08, 32).rotateZ(Math.PI / 2), glass, 0.715 * s, 1.339, 0.63)
    block('#75ccda', s * 0.755, 1.429, 0.63, 0.018, 0.048, 0.201)
    // Rubber tyre fenders, suspended on short loops of rope.
    for (const z of [-0.7, 0.45]) {
      const x = s * (z < 0 ? 1.154 : 1.115)
      block(cream, x, 0.778, z, 0.059, 0.229, 0.057)
      block(cream, x - s * 0.089, 0.865, z, 0.235, 0.056, 0.057)
      drum(brass, x - s * 0.18, 0.838, z, 0.056, 0.09)
      ring(rubber, x, 0.438, z, 0.231, 0.09, Math.PI / 2)
    }
    for (const z of [-1.075, 1.185]) {
      const x = s * (z < 0 ? 0.678 : 0.57),
        y = z < 0 ? 0.963 : 1.004
      drum(navy, x, y, z, 0.075, 0.252)
      drum(brass, x, y + 0.126, z, 0.118, 0.075)
    }
  }
  // A little step at the helm gives the captain a view over the roof.
  block(wood, 0, 0.868, -0.662, 0.844, 0.126, 0.734)
  block('#f2b868', 0, 0.942, -0.662, 0.87, 0.044, 0.748)
  block(wood, 0, 1.302, 0.007, 0.901, 0.191, 0.194)
  ring(wood, 0, 1.544, -0.176, 0.234, 0.038)
  for (let i = 0; i < 3; i++)
    part(new T.CylinderGeometry(0.019, 0.019, 0.57, 8).rotateZ((i * Math.PI) / 3), brass, 0, 1.544, -0.176)
  part(new T.SphereGeometry(0.071, 14, 10), brass, 0, 1.544, -0.18)

  // A chunky striped life ring is the landmark from the chase camera.
  ring(cream, 0, 0.721, -1.84, 0.287, 0.092)
  for (let i = 0; i < 4; i++)
    part(
      new T.TorusGeometry(0.287, 0.096, 10, 9, 0.715).rotateZ((i * Math.PI) / 2 - 0.357),
      red,
      0,
      0.721,
      -1.84,
    )

  // Offset the funnel to keep the fox's ears in silhouette.
  const x = 0.498,
    z = 0.568
  drum(navy, x, 1.927, z, 0.291, 0.127)
  drum(red, x, 2.284, z, 0.218, 0.642)
  drum(cream, x, 2.29, z, 0.224, 0.18)
  drum(navy, x, 2.628, z, 0.264, 0.128)
  part(new T.TorusGeometry(0.226, 0.048, 10, 32).rotateX(Math.PI / 2), navy, x, 2.677, z)
  drum('#101929', x, 2.694, z, 0.185, 0.007)
  drum(brass, -0.516, 2.01, 0.67, 0.063, 0.32)
  part(new T.CylinderGeometry(0.138, 0.055, 0.249, 18).rotateX(Math.PI / 2), brass, -0.516, 2.162, 0.751)
  part(new T.CircleGeometry(0.109, 18), wood, -0.516, 2.162, 0.878)

  const fixed = new T.Mesh(
    mergeGeometries(trim),
    brushed(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.62 })),
  )
  const hull = new T.Mesh(mergeGeometries(enamel), paint)
  fixed.castShadow = fixed.receiveShadow = hull.castShadow = hull.receiveShadow = true
  group.add(fixed, hull)

  // Three overlapping pairs of steam bubbles. Accumulate phase so changing
  // throttle never jumps a puff halfway through its arc.
  const puffs = new T.InstancedMesh(
    new T.SphereGeometry(1, 12, 8),
    new T.MeshBasicMaterial({
      color: '#fff9e7',
      transparent: true,
      depthWrite: false,
      opacity: 0.64,
    }),
    6,
  )
  puffs.visible = false
  puffs.frustumCulled = false
  puffs.position.set(x, 2.697, z)
  group.add(puffs)
  const matrix = new T.Matrix4()
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let phase = 0
  return (dt: number, pace: number) => {
    puffs.visible = !reduced.matches
    if (!puffs.visible) return
    phase = (phase + dt * (0.49 + 0.52 * pace)) % 1
    for (let i = 0; i < 3; i++) {
      const t = (phase + i / 3) % 1
      const r = (0.137 + 0.16 * t) * Math.sin(Math.PI * t) ** 0.64
      const dx = 0.23 * t + 0.126 * Math.sin(t * 8)
      const dy = t * 1.46,
        dz = -t * t * (0.82 + pace * 1.8)
      puffs.setMatrixAt(i * 2, matrix.makeScale(r, r * 0.91, r).setPosition(dx, dy, dz))
      puffs.setMatrixAt(
        i * 2 + 1,
        matrix.makeScale(r * 0.72, r * 0.72, r * 0.72).setPosition(dx - r * 0.86, dy + 0.42 * r, dz),
      )
    }
    puffs.instanceMatrix.needsUpdate = true
  }
}
