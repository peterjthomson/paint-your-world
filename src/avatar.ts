import * as T from 'three'
import type { Mode } from './rides'
import { life, type Look } from './life'

const cream = '#fff3d9',
  ink = '#482a29',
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

// A tapered silhouette following a curved spine, for ears and tails.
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

function model(look: Look) {
  const { animal, fur, cloth: shirt, outfit, shoes } = look
  const penguin = animal === 'Penguin',
    bear = animal === 'Polar bear',
    cat = animal === 'Cat',
    dog = animal === 'Dog',
    fox = animal === 'Fox',
    tiger = animal === 'Tiger',
    lemur = animal === 'Lemur'
  const trimFur = () => (tiger ? ink : '#' + new T.Color(fur).multiplyScalar(0.48).getHexString())
  const paws = penguin ? fur : dog || bear ? cream : ink
  const trim = '#' + new T.Color(shirt).multiplyScalar(0.5).getHexString()
  const body = new T.Group()
  const bounce = joint(body, 0, 0, 0)
  const head = joint(bounce, 0, 1.45, 0.025)
  head.scale.setScalar(bear ? 0.94 : 0.87)
  const eyes: T.Group[] = [],
    ears: T.Group[] = [],
    legs: T.Group[] = []
  const tail = joint(bounce, 0, 0.53, -0.26)
  if (bear || penguin) oval(tail, fur, 0, 0.04, -0.02, 0.13, 0.12, 0.13)
  else if (!fox) {
    const stripe = lemur || tiger
    const radius = lemur || dog ? 0.114 : 0.077
    const rings: Ring[] = Array.from({ length: 14 }, (_, i) => {
      const k = i / 13
      return [
        -Math.sin(k * 2.1) * (dog ? 0.65 : 0.86),
        k * k * (lemur ? 1.2 : 0.95) - Math.sin(k * 3) * 0.22,
        -0.27 * Math.sin(k * 2.7),
        i === 13 ? 0.002 : radius,
      ]
    })
    tuft(
      tail,
      rings,
      rings.map((_, i) => (stripe ? (i % 2 ? ink : lemur ? cream : fur) : i > 10 ? cream : fur)),
    )
  } else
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
    if (penguin) {
      oval(head, cream, s * 0.179, -0.046, 0.35, 0.272, 0.352, 0.157).rotation.z = -s * 0.13
    } else if (dog) {
      ear.position.set(s * 0.492, 0.23, 0)
      ear.rotation.z = s * 0.13
      oval(ear, '#653f35', s * 0.072, -0.223, 0.065, 0.167, 0.376, 0.21)
    } else if (!fox && !cat) {
      ear.position.x = s * 0.42
      oval(ear, lemur ? cream : fur, 0, 0.075, 0, 0.196, 0.198, 0.149)
      oval(ear, lemur ? ink : '#db907f', 0, 0.075, 0.09, 0.134, 0.131, 0.068)
    } else {
      if (cat) ear.scale.set(0.93, 0.79, 1)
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
    }
    if (lemur || (dog && s === 1))
      oval(head, lemur ? '#413646' : '#7e4936', s * 0.227, 0.029, 0.403, 0.17, 0.177, 0.074).rotation.y =
        s * 0.32
    if (tiger || cat)
      for (let j = 0; j < 3; j++) {
        oval(head, trimFur(), s * 0.506, 0.12 - j * 0.092, 0.19, 0.12, 0.029, 0.139).rotation.z = -s * 0.22
        oval(
          head,
          trimFur(),
          s * j * 0.098,
          0.329,
          0.36 - j * 0.013,
          0.037,
          0.16 - j * 0.024,
          0.039,
        ).rotation.x = -0.76
      }
    if (animal === 'Cheetah')
      for (let j = 0; j < 32; j++) {
        const a = j * 2.4,
          y = 0.12 + 0.34 * Math.sin(j * 1.11),
          r = Math.sqrt(1 - (y / 0.51) ** 2)
        if (Math.cos(a) > 0.48 && y < 0.24) continue
        oval(head, ink, s * Math.abs(Math.sin(a)) * 0.588 * r, y, Math.cos(a) * 0.49 * r, 0.05, 0.044, 0.044)
      }
    if (!penguin) {
      const cheek = oval(head, cream, s * 0.245, -0.205, 0.236, 0.334, 0.227, 0.262)
      cheek.rotation.z = 0.24 * s
      if (fox || lemur)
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
    }
    const eye = joint(head, s * 0.227, 0.024, penguin ? 0.503 : 0.465)
    eyes.push(eye)
    eye.rotation.y = 0.35 * s
    oval(eye, '#2d1c26', 0, 0, 0, 0.074, 0.106, 0.044)
    oval(eye, lemur ? '#ffb532' : cat ? '#66bd9f' : '#9b5140', 0, -0.031, 0.019, 0.062, 0.064, 0.038)
    oval(eye, '#231827', 0, 0.012, 0.04, 0.051, 0.072, 0.031)
    oval(eye, '#ffecd2', 0.027, -0.034, 0.063, 0.011, 0.012, 0.009)
    oval(eye, '#fffaf3', -0.013, 0.045, 0.067, 0.025, 0.027, 0.009)
    oval(head, '#ff9d7f', s * 0.346, -0.109, 0.464, 0.064, 0.029, 0.018).rotation.y = s * 0.45
    if (!penguin && !lemur)
      oval(head, '#813825', s * 0.235, 0.17, 0.43, 0.062, 0.018, 0.018).rotation.z = -s * 0.22
    const leg = joint(body, s * 0.152, 0.457, 0)
    legs.push(leg)
    oval(leg, '#305578', 0, -0.112, 0, 0.122, 0.177, 0.128)
    oval(leg, ink, 0, -0.293, 0, 0.108, 0.138, 0.111)
    oval(leg, shoes, 0, -0.333, 0.048, 0.136, 0.114, 0.187)
    oval(leg, cream, 0, -0.389, 0.048, 0.135, 0.059, 0.187)
  }
  if (look.hat === 'Beret') {
    const beret = joint(head, 0, 0.427, 0.14)
    beret.rotation.z = -0.19
    oval(beret, trim, 0, 0, 0, 0.473, 0.076, 0.377)
    oval(beret, shirt, 0.033, 0.08, 0, 0.512, 0.145, 0.391)
    oval(beret, gold, 0.033, 0.225, 0, 0.049, 0.048, 0.049)
  } else if (look.hat === 'Crown') {
    part(head, new T.CylinderGeometry(0.26, 0.22, 0.15, 18), gold, 0, 0.516, 0.14)
    for (let i = 0; i < 7; i++) {
      const x = 0.221 * Math.sin((i * 6.283) / 7),
        z = 0.14 + 0.221 * Math.cos((i * 6.283) / 7)
      part(head, new T.ConeGeometry(0.111, 0.19, 6), gold, x, 0.654, z)
      oval(head, '#ffeb98', x, 0.753, z, 0.03, 0.03, 0.03)
    }
    oval(head, '#d93a53', 0, 0.55, 0.4, 0.049, 0.068, 0.031)
  }
  if (penguin) oval(head, '#ffa01e', 0, -0.1, 0.51, 0.127, 0.075, 0.118)
  else {
    oval(head, cream, 0, -0.183, 0.405, 0.274, 0.198, 0.193)
    oval(head, cat ? '#d7787b' : ink, 0, -0.104, 0.59, 0.077, 0.049, 0.046)
    oval(head, '#f6e4ce', -0.027, -0.081, 0.623, 0.016, 0.009, 0.009)
    const smile = new T.CatmullRomCurve3([
      new T.Vector3(-0.076, -0.214, 0.586),
      new T.Vector3(0, -0.246, 0.589),
      new T.Vector3(0.076, -0.214, 0.586),
    ])
    part(head, new T.TubeGeometry(smile, 12, 0.009, 6, false), ink, 0, 0, 0)
    if (cat || tiger || animal === 'Cheetah')
      for (const side of [-1, 1])
        for (let i = 0; i < 3; i++)
          oval(head, '#785153', side * 0.476, -0.14 - i * 0.055, 0.464, 0.192, 0.006, 0.007).rotation.z =
            side * (0.16 - i * 0.12)
  }
  const sailor = outfit === 'Sailor',
    dress = outfit === 'Dress'
  oval(bounce, sailor ? cream : shirt, 0, 0.73, 0, 0.336, 0.425, 0.293)
  if (dress) {
    part(bounce, new T.CylinderGeometry(0.262, 0.449, 0.393, 36), shirt, 0, 0.518, 0)
    part(bounce, new T.CylinderGeometry(0.421, 0.447, 0.042, 36), cream, 0, 0.346, 0)
    oval(bounce, trim, 0, 0.72, 0, 0.349, 0.045, 0.301)
    for (const s of [-1, 1])
      oval(bounce, gold, s * 0.074, 0.72, 0.31, 0.091, 0.069, 0.047).rotation.z = s * 0.21
  } else if (sailor) {
    for (let i = 0; i < 4; i++) {
      const y = 0.487 + i * 0.12,
        r = Math.sqrt(1 - ((y - 0.73) / 0.425) ** 2)
      oval(bounce, shirt, 0, y, 0, 0.352 * r, 0.056, 0.309 * r)
    }
  } else {
    oval(bounce, trim, 0, 0.434, 0, 0.32, 0.079, 0.282)
    for (let i = 0; i < 3; i++) oval(bounce, gold, 0, 0.562 + i * 0.149, 0.292, 0.032, 0.032, 0.019)
  }
  const scarf = sailor ? '#d44738' : dress ? cream : gold
  oval(bounce, scarf, 0, 1.041, 0, 0.381, 0.104, 0.343)
  oval(bounce, scarf, 0.19, 0.983, 0.271, 0.087, 0.079, 0.077)
  oval(bounce, scarf, 0.238, 0.908, 0.277, 0.051, 0.132, 0.046).rotation.z = 0.43
  function sleeve(s: number) {
    const arm = joint(bounce, s * 0.295, 0.928, 0)
    arm.rotation.z = s * 0.305
    oval(arm, shirt, 0, -0.16, 0, 0.125, 0.222, 0.131)
    oval(arm, sailor || dress ? cream : trim, 0, -0.293, 0, 0.121, 0.065, 0.126)
    oval(arm, paws, 0, -0.366, 0, 0.11, 0.122, 0.11)
    return arm
  }
  const left = sleeve(-1),
    right = sleeve(1)
  const bag = joint(bounce, 0, 0.69, -0.255)
  oval(bag, '#975331', 0, 0, 0, 0.269, 0.259, 0.125)
  oval(bag, '#d2843f', 0, 0.048, -0.063, 0.256, 0.172, 0.102)
  oval(bag, gold, 0, -0.014, -0.163, 0.049, 0.05, 0.022)
  for (const s of [-1, 1])
    oval(bag, '#9e562f', s * 0.196, 0.07, 0.204, 0.047, 0.197, 0.295).rotation.z = -s * 0.17
  part(bag, new T.CylinderGeometry(0.079, 0.079, 0.48, 24), cream, 0, 0.207, -0.092).rotation.z = 1.571
  for (const side of [-1, 1]) {
    part(
      bag,
      new T.CylinderGeometry(0.082, 0.082, 0.044, 24),
      '#844832',
      side * 0.144,
      0.207,
      -0.092,
    ).rotation.z = 1.571
    oval(bag, '#6d3425', side * 0.14, -0.022, -0.121, 0.033, 0.145, 0.035)
    part(bag, new T.BoxGeometry(0.07, 0.05, 0.016), gold, side * 0.14, -0.051, -0.156)
  }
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

    mode: Mode,
    pace: number,
    turn: number,
    sitting = false,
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
    head.rotation.z = 0.041 * Math.cos(1.47 * time)
    for (let i = 0; i < 2; i++) {
      legs[i].rotation.x = sitting ? -1.3 : sway * (i ? 1 : -1) * 0.72
      ears[i].rotation.x =
        Math.pow(Math.max(0, Math.sin(2.2 * time + i * 0.16)), 12) * 0.155 - 0.065 - wind * 0.23
      eyes[i].scale.y = 1 - 0.95 * Math.pow(Math.max(0, Math.sin(1.75 * time)), 100)
    }
    left.rotation.x = mode === 'Walk' ? 0.64 * sway : -1.13
    right.rotation.x = mode === 'Walk' ? -0.64 * sway : -1.13
    tail.visible = !sitting
    shadow.visible &&= !sitting
    tail.rotation.y = Math.sin(2.9 * time) * 0.28 - wind * 0.61 + turn * 0.23
    tail.rotation.z = 0.08 * Math.sin(time * 3.24)
  }
  function dispose() {
    body.removeFromParent()
    body.traverse((part) => {
      if (!(part instanceof T.Mesh)) return
      if (part.geometry !== sphere) part.geometry.dispose()
      if (![...materials.values()].includes(part.material)) part.material.dispose()
    })
  }
  return { body, update, dispose }
}

// Keep these two transforms stable while changing clothes, including on rides.
export function avatar(look = life.look) {
  const body = new T.Group(),
    rider = joint(body, 0, 0, 0)
  let current = model(look)
  rider.add(current.body)
  return {
    body,
    rider,
    dispose: () => current.dispose(),
    wear() {
      current.dispose()
      current = model(life.look)
      rider.add(current.body)
    },
    update(...args: Parameters<typeof current.update>) {
      current.update(...args)
    },
  }
}
