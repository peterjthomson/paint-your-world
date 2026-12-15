import * as T from 'three'
import type { Mode } from './rides'
import { texture } from './art'

const fur = '#f87926',
  cream = '#fff3d9',
  ink = '#482a29',
  shirt = '#179f9f',
  gold = '#ffbc35'
const materials = new Map<string, T.MeshStandardMaterial>()
const sphere = new T.SphereGeometry(1, 32, 20)

function part(group: T.Object3D, geometry: T.BufferGeometry, color: string, x: number, y: number, z: number) {
  if (!materials.has(color)) materials.set(color, new T.MeshStandardMaterial({ color, roughness: 0.82 }))
  const mesh = new T.Mesh(geometry, materials.get(color))
  mesh.position.set(x, y, z)
  mesh.castShadow = true
  mesh.receiveShadow = true
  group.add(mesh)
  return mesh
}
function oval(
  group: T.Object3D,
  color: string,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
) {
  const ball = part(group, sphere, color, x, y, z)
  ball.scale.set(w, h, d)
  return ball
}
function joint(parent: T.Object3D, x: number, y: number, z: number) {
  const pivot = new T.Group()
  parent.add(pivot)
  pivot.position.set(x, y, z)
  return pivot
}

// A tapered silhouette following a curved spine, shared by brush, ears and tail.
type Ring = [number, number, number, number]
function tuft(group: T.Object3D, rings: Ring[], colors: string[], flatten = 1) {
  const curve = new T.CatmullRomCurve3(rings.map(([x, y, z]) => new T.Vector3(x, y, z)))
  const n = (rings.length - 1) * 4
  const { normals, binormals } = curve.computeFrenetFrames(n, false)
  const geo = new T.BufferGeometry(),
    positions = [],
    indices = [],
    tints = []
  const sides = 24
  for (let i = 0; i <= n; i++) {
    const p = curve.getPoint(i / n)
    const k = Math.min(Math.floor(i / 4), rings.length - 2)
    const r = T.MathUtils.lerp(rings[k][3], rings[k + 1][3], i / 4 - k)
    const tint = new T.Color(colors[Math.min(Math.round(i / 4), colors.length - 1)])
    for (let j = 0; j < sides; j++) {
      const a = (j / sides) * Math.PI * 2
      const offset = normals[i]
        .clone()
        .multiplyScalar(Math.cos(a) * r)
        .addScaledVector(binormals[i], Math.sin(a) * r)
      offset.z *= flatten
      positions.push(...offset.add(p).toArray())
      tints.push(...tint.toArray())
      if (i === n) continue
      const b = i * sides + j,
        c = i * sides + ((j + 1) % sides)
      indices.push(b, c, b + sides, c, c + sides, b + sides)
    }
  }
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(tints, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  const mesh = new T.Mesh(geo, new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide }))
  mesh.castShadow = true
  group.add(mesh)
  return mesh
}

export function makeFox() {
  const body = new T.Group()
  const bounce = joint(body, 0, 0, 0)
  const head = joint(bounce, 0, 1.39, 0.025)
  const eyes: T.Group[] = [],
    ears: T.Group[] = [],
    legs: T.Group[] = []
  const tail = joint(bounce, 0, 0.53, -0.26)
  tuft(
    tail,
    [
      [0, 0, 0, 0.045],
      [-0.18, -0.09, -0.17, 0.144],
      [-0.42, -0.115, -0.25, 0.224],
      [-0.66, -0.015, -0.27, 0.256],
      [-0.85, 0.16, -0.21, 0.246],
      [-0.97, 0.36, -0.14, 0.203],
      [-1.045, 0.54, -0.09, 0.12],
      [-1.06, 0.7, -0.04, 0.035],
      [-1.04, 0.74, -0.03, 0.003],
    ],
    [fur, fur, fur, fur, fur, cream],
  )
  oval(head, fur, 0, 0, 0, 0.604, 0.51, 0.504)
  for (const s of [-1, 1]) {
    const ear = joint(head, s * 0.346, 0.267, -0.02)
    ears.push(ear)
    ear.rotation.z = -0.28 * s
    tuft(
      ear,
      [
        [0, -0.15, 0, 0.16],
        [0, 0, 0, 0.238],
        [0, 0.16, 0, 0.202],
        [0, 0.31, 0, 0.148],
        [0, 0.43, 0, 0.093],
        [0, 0.507, 0, 0.043],
        [0, 0.525, 0, 0.003],
      ],
      [fur, fur, fur, fur, ink, ink],
      0.64,
    )
    tuft(
      ear,
      [
        [0, 0, 0.113, 0.076],
        [0, 0.12, 0.11, 0.133],
        [0, 0.23, 0.096, 0.089],
        [0, 0.32, 0.072, 0.052],
        [0, 0.399, 0.055, 0.001],
      ],
      ['#ffd3af', '#ffa989', '#ffab97'],
      0.32,
    )
    const cheek = oval(head, cream, s * 0.245, -0.205, 0.236, 0.334, 0.227, 0.262)
    cheek.rotation.z = 0.24 * s
    for (const dy of [-0.025, 0.091]) {
      tuft(
        head,
        [
          [s * 0.31, -0.26 + dy, 0.15, 0.09],
          [s * 0.48, -0.207 + dy, 0.148, 0.127],
          [s * 0.583, -0.157 + dy, 0.128, 0.065],
          [s * 0.657, -0.107 + dy, 0.107, 0.002],
        ],
        [cream],
      )
    }
    const eye = joint(head, s * 0.227, 0.024, 0.46)
    eyes.push(eye)
    eye.rotation.y = 0.35 * s
    oval(eye, ink, 0, 0, 0, 0.058, 0.091, 0.039)
    oval(eye, '#fffaf3', -0.013, 0.04, 0.035, 0.017, 0.019, 0.009)
    oval(head, '#ff9d7f', s * 0.346, -0.109, 0.464, 0.064, 0.029, 0.018).rotation.y = s * 0.45
    oval(head, '#813825', s * 0.235, 0.17, 0.43, 0.062, 0.018, 0.018).rotation.z = -s * 0.22
    const leg = joint(body, s * 0.152, 0.457, 0)
    legs.push(leg)
    oval(leg, '#305578', 0, -0.112, 0, 0.122, 0.177, 0.128)
    oval(leg, ink, 0, -0.293, 0, 0.108, 0.138, 0.111)
    oval(leg, '#693c30', 0, -0.333, 0.048, 0.136, 0.114, 0.187)
    oval(leg, '#e59242', 0, -0.389, 0.048, 0.135, 0.059, 0.187)
  }
  oval(head, cream, 0, -0.183, 0.405, 0.274, 0.198, 0.193)
  oval(head, ink, 0, -0.104, 0.59, 0.077, 0.049, 0.046)
  oval(head, '#f6e4ce', -0.027, -0.081, 0.623, 0.016, 0.009, 0.009)
  const smile = new T.CatmullRomCurve3([
    new T.Vector3(-0.076, -0.214, 0.586),
    new T.Vector3(0, -0.246, 0.589),
    new T.Vector3(0.076, -0.214, 0.586),
  ])
  part(head, new T.TubeGeometry(smile, 12, 0.009, 6, false), ink, 0, 0, 0)
  // Teal painter's jacket and knotted golden neckerchief.
  oval(bounce, shirt, 0, 0.672, 0, 0.334, 0.397, 0.291)
  oval(bounce, '#11787e', 0, 0.434, 0, 0.32, 0.079, 0.282)
  for (let i = 0; i < 2; i++) oval(bounce, gold, 0, 0.568 + i * 0.158, 0.285, 0.031, 0.032, 0.019)
  oval(bounce, gold, 0, 0.971, 0, 0.382, 0.094, 0.346)
  oval(bounce, '#ffa82c', 0.19, 0.915, 0.271, 0.086, 0.079, 0.077)
  oval(bounce, gold, 0.238, 0.849, 0.277, 0.049, 0.125, 0.046).rotation.z = 0.43
  const left = joint(bounce, -0.298, 0.848, 0)
  left.rotation.z = -0.25
  oval(left, shirt, 0, -0.124, 0, 0.121, 0.202, 0.127)
  oval(left, ink, 0, -0.301, 0, 0.113, 0.123, 0.114)
  const right = joint(bounce, 0.326, 0.805, 0)
  oval(right, shirt, 0.057, -0.05, 0.081, 0.15, 0.136, 0.157)
  oval(right, ink, 0.18, -0.026, 0.168, 0.12, 0.126, 0.119)
  const brush = joint(right, 0.183, -0.026, 0.187)
  brush.rotation.z = -0.49
  const shaft = (color: string, top: number, bottom: number, y: number, len: number) =>
    part(brush, new T.CylinderGeometry(top, bottom, len, 24), color, 0, y, 0)
  shaft('#815046', 0.045, 0.021, 0.103, 0.92)
  shaft('#ffba42', 0.091, 0.056, 0.6, 0.215)
  shaft('#ffef97', 0.089, 0.089, 0.526, 0.034)
  shaft('#ffef97', 0.109, 0.109, 0.707, 0.052)
  tuft(
    brush,
    [
      [0, 0.717, 0, 0.085],
      [0, 0.805, 0, 0.14],
      [0, 0.92, 0, 0.136],
      [0.018, 1.002, 0, 0.09],
      [0.071, 1.09, 0, 0.042],
      [0.096, 1.15, 0, 0.001],
    ],
    ['#ffe0af', '#ffefd1', '#fff'],
  )
  const tip = joint(brush, 0.075, 1.09, 0)
  const glint = new T.SpriteMaterial({
    transparent: true,
    depthWrite: false,
    map: texture(64, (c) => {
      c.fillStyle = '#fffac5'
      c.beginPath()
      c.moveTo(32, 0)
      c.bezierCurveTo(36, 26, 38, 28, 64, 32)
      c.bezierCurveTo(38, 36, 36, 38, 32, 64)
      c.bezierCurveTo(28, 38, 26, 36, 0, 32)
      c.bezierCurveTo(26, 28, 28, 26, 32, 0)
      c.fill()
    }),
  })
  const magic = Array.from({ length: 5 }, () => {
    const star = new T.Sprite(glint)
    tip.add(star)
    return star
  })
  const paint = tuft(
    brush,
    [
      [0, 0.847, 0, 0.147],
      [0, 0.926, 0, 0.139],
      [0.021, 1.015, 0, 0.094],
      [0.068, 1.098, 0, 0.049],
      [0.096, 1.16, 0, 0.002],
    ],
    ['#ffffff'],
  )
  const bag = joint(bounce, 0, 0.69, -0.255)
  oval(bag, '#975331', 0, 0, 0, 0.269, 0.259, 0.125)
  oval(bag, '#d2843f', 0, 0.048, -0.063, 0.256, 0.172, 0.102)
  oval(bag, gold, 0, -0.014, -0.163, 0.049, 0.05, 0.022)
  for (const s of [-1, 1])
    oval(bag, '#9e562f', s * 0.196, 0.07, 0.204, 0.047, 0.197, 0.295).rotation.z = -s * 0.17
  // The strap and headset stay visible in the chase view. The glass is
  // translucent so the fox can still blink when facing the camera.
  const goggles = joint(head, 0, 0.036, 0)
  const headset = joint(goggles, 0, 0, 0)
  const strap = part(goggles, new T.CylinderGeometry(1, 1, 0.113, 48, 1, true), ink, 0, 0, 0)
  strap.scale.set(0.611, 1, 0.512)
  const buckle = part(goggles, new T.BoxGeometry(0.2, 0.137, 0.034), gold, 0, 0, -0.51)
  part(buckle, new T.BoxGeometry(0.14, 0.08, 0.038), shirt, 0, 0, 0)
  const glass = new T.MeshStandardMaterial({
    color: '#64ddff',
    roughness: 0.14,
    transparent: true,
    opacity: 0.31,
    depthWrite: false,
  })
  for (const side of [-1, 1]) {
    const lens = joint(goggles, side * 0.224, 0, 0.472)
    lens.rotation.y = side * 0.34
    const rim = part(lens, new T.TorusGeometry(0.16, 0.034, 10, 36), ink, 0, 0, 0.033)
    rim.scale.x = 1.11
    part(rim, new T.TorusGeometry(0.154, 0.015, 8, 36), gold, 0, 0, 0.028)
    oval(lens, shirt, 0, 0, 0.059, 0.166, 0.148, 0.063).material = glass
    oval(lens, cream, -0.061, 0.079, 0.114, 0.041, 0.014, 0.009).rotation.z = 0.51
    oval(headset, ink, side * 0.574, 0.016, -0.055, 0.124, 0.188, 0.186)
    oval(headset, shirt, side * 0.633, 0.016, -0.055, 0.102, 0.152, 0.155)
    oval(headset, gold, side * 0.693, 0.016, -0.055, 0.058, 0.102, 0.099)
  }
  oval(goggles, gold, 0, 0.018, 0.544, 0.057, 0.023, 0.022)
  const vest = joint(bounce, 0, 0.696, 0)
  oval(vest, '#fb6f20', 0, 0, 0, 0.381, 0.304, 0.332)
  for (const side of [-1, 1]) {
    oval(vest, gold, side * 0.17, 0.019, 0, 0.121, 0.318, 0.319)
    oval(vest, cream, side * 0.17, 0.11, -0.304, 0.064, 0.046, 0.017)
  }
  oval(vest, ink, 0, -0.094, 0, 0.385, 0.051, 0.343)
  const shadow = new T.Mesh(
    new T.CircleGeometry(0.47, 28),
    new T.MeshBasicMaterial({ color: 0x713927, transparent: true, opacity: 0.22, depthWrite: false }),
  )
  shadow.rotation.x = -Math.PI / 2
  shadow.position.y = 0.025
  body.add(shadow)
  let step = 0
  function update(
    time: number,
    dt: number,
    walk: number,
    cast: number,
    color: string,
    mode: Mode,
    pace: number,
    turn: number,
  ) {
    const flying = mode === 'Plane'
    const jet = mode === 'Jet Ski'
    goggles.visible = flying || jet
    headset.visible = flying
    vest.visible = jet || mode === 'Boat'
    bag.visible = !vest.visible
    shadow.visible = mode === 'Walk'
    const wind = Math.min(1, pace)
    bounce.rotation.x = (jet ? 0.2 : 0.075) * wind
    bounce.rotation.z = (jet ? 0.21 : 0.12) * turn * wind
    tail.position.y = jet ? 0.74 : 0.53
    step += dt * walk * 3.3
    const sway = walk ? Math.sin(step) : 0
    bounce.position.y = 0.014 * Math.sin(2.6 * time) + Math.abs(sway) * 0.055
    head.rotation.y = 0.084 * Math.sin(1.62 * time) - 0.41 * turn * wind
    head.rotation.z = 0.041 * Math.cos(1.47 * time) - 0.1 * cast
    for (let i = 0; i < 2; i++) {
      legs[i].rotation.x = sway * (i ? 1 : -1) * 0.72
      ears[i].rotation.x =
        Math.pow(Math.max(0, Math.sin(2.2 * time + i * 0.16)), 12) * 0.155 - 0.065 - wind * 0.23
      eyes[i].scale.y = 1 - 0.95 * Math.pow(Math.max(0, Math.sin(1.75 * time)), 100)
    }
    left.rotation.x = mode === 'Walk' ? 0.64 * sway : -1.13
    right.rotation.z = cast * 0.58 - 0.06 + 0.07 * Math.sin(time * 3)
    brush.rotation.x = cast * 1.28
    for (const [i, star] of magic.entries()) {
      const a = i * 2.4 + time * 0.93
      star.position.set(0.223 * Math.cos(a), 0.08 + Math.sin(a) * 0.235, Math.sin(a * 2) * 0.17)
      star.scale.setScalar(0.03 + 0.104 * Math.pow(Math.sin(i * 1.84 + time * 3), 4))
    }
    paint.material.color.set(color)
    tail.rotation.y = Math.sin(2.9 * time) * 0.28 - wind * 0.61 + turn * 0.23
    tail.rotation.z = 0.08 * Math.sin(time * 3.24)
  }
  const player = new T.Group()
  player.add(body)
  return { body: player, rider: body, tip, update }
}
