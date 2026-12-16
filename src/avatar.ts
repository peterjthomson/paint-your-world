import * as T from 'three'
import type { Mode } from './rides'
import type { Foot } from './foot'
import { life, type Look } from './life'
import {
  cream,
  ink,
  gold,
  joint,
  oval,
  part,
  shade,
  sweep,
  type Knot,
  disposeModel,
  furSurface,
  groom,
} from './sculpt'
import { face } from './face'
import { wisp } from './wisp'
import { dressBody } from './outfits'

// Thumbnails use the sculpted skin alone. Add a lighter coat in the world and
// the full set of fur strands for close-up wardrobe shots.
function model(look: Look, density: number) {
  const { animal, fur, cloth: shirt, outfit } = look
  const penguin = animal === 'Penguin',
    bear = animal === 'Polar bear',
    fox = animal === 'Fox',
    lemur = animal === 'Lemur'
  const trim = shade(shirt, 0.5)
  const body = new T.Group()
  const bounce = joint(body, 0, 0, 0)
  const head = joint(bounce, 0, 1.684, 0.033)
  head.scale.setScalar(bear ? 0.865 : 0.804)
  const expression = face(head, look, density)
  const wish = outfit === 'Robe' && density === 1 ? wisp(bounce) : null
  const pose = dressBody(body, bounce, look, density)
  const tail = joint(bounce, 0, 0.53, -0.26)
  if (bear || penguin) oval(tail, fur, 0, 0.04, -0.02, 0.13, 0.12, 0.13)
  else if (!fox) {
    const stripe = lemur || animal === 'Tiger'
    const radius = lemur || animal === 'Dog' ? 0.114 : 0.077
    const rings: Knot[] = Array.from({ length: 14 }, (_, i) => {
      const k = i / 13
      return [
        -Math.sin(k * 2.1) * (animal === 'Dog' ? 0.65 : 0.86),
        k * k * (lemur ? 1.2 : 0.95) - Math.sin(k * 3) * 0.22,
        -0.27 * Math.sin(k * 2.7),
        i === 13 ? 0.002 : radius,
      ]
    })
    const plume = sweep(
      tail,
      furSurface,
      rings,
      1,
      rings.map((_, i) => (stripe ? (i % 2 ? ink : lemur ? cream : fur) : i > 10 ? cream : fur)),
      18,
    )
    groom(plume, Math.floor(3500 * density), (p, _, dir) => {
      dir.set(-0.86 - p.x, Math.max(0.14, -p.x), 0.15)
      return 0.057
    })
  } else {
    const plume = sweep(
      tail,
      furSurface,
      [
        [0, 0, 0, 0.065],
        [-0.169, -0.079, -0.175, 0.13],
        [-0.407, -0.114, -0.266, 0.198],
        [-0.65, -0.01, -0.278, 0.236],
        [-0.812, 0.169, -0.252, 0.236],
        [-0.927, 0.376, -0.195, 0.189],
        [-0.973, 0.541, -0.116, 0.116],
        [-1.04, 0.707, -0.058, 0.031],
        [-1.101, 0.781, -0.029, 0.003],
      ],
      1,
      [shade(fur, 0.45), fur, fur, fur, fur, cream, cream, cream, cream],
      24,
    )
    groom(plume, Math.floor(9400 * density), (p, _, dir) => {
      dir.set(-1.12 - p.x, Math.max(0.02, -p.x - 0.1), 0.15)
      return 0.118
    })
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
  const bag = joint(bounce, 0, 0.957, -0.227)
  bag.scale.set(0.87, 0.94, 0.81)
  oval(bag, '#975331', 0, 0, 0, 0.269, 0.259, 0.125)
  oval(bag, '#d2843f', 0, 0.048, -0.063, 0.256, 0.172, 0.102)
  oval(bag, gold, 0, -0.014, -0.163, 0.049, 0.05, 0.022)
  for (const s of [-1, 1])
    oval(bag, '#9e562f', s * 0.196, 0.089, 0.232, 0.036, 0.251, 0.305).rotation.z = -s * 0.17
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
  strap.scale.set(0.552, 1, 0.513)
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
    const lens = joint(goggles, side * 0.221, 0, 0.515)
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
  const vest = joint(bounce, 0, 0.963, 0)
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
    closeUp = 0,
    drop?: number,
    foot?: Foot,
    diving = false,
  ) {
    const swimming = foot?.swimming ?? false
    const jumping = foot?.airborne ?? false
    const waterGear = swimming || foot?.waterLeap === true
    const flying = mode === 'Plane' && drop === undefined
    const jet = mode === 'Jet Ski' || mode === 'Hovercraft' || mode === 'Quad bike'
    goggles.visible = flying || jet || waterGear || diving
    headset.visible = flying
    vest.visible = waterGear || (((jet && mode !== 'Quad bike') || mode === 'Boat') && drop === undefined)
    bag.visible = !vest.visible && outfit === 'Coat'
    shadow.visible = mode === 'Walk' && !swimming && !jumping
    const wind = Math.min(1, pace)
    bounce.rotation.x = (jet ? 0.2 : 0.075) * wind
    bounce.rotation.z = (jet ? 0.21 : 0.12) * turn * wind
    // Keep the brush above the seat and the rounded deck when riding.
    const raisedTail = flying || jet || mode === 'Boat'
    tail.position.y = raisedTail ? 0.84 : 0.668
    step += dt * Math.min(walk * 2.92, 14.8)
    const sway = walk && !jumping ? Math.sin(step) : 0
    const stroke = swimming ? 0.49 + 0.34 * Math.min(1, walk / 2.4) : 0
    const flip = foot?.flip && !matchMedia('(prefers-reduced-motion: reduce)').matches ? foot.flip : 0
    const lean = flip + stroke + (jumping ? 0.22 : 0)
    // Pivot around the hips, leaving eyes and ears above the water.
    body.rotation.x = lean
    body.position.set(
      0,
      0.91 * (1 - Math.cos(lean)) -
        (swimming ? 0.98 - 0.053 * Math.cos(4.8 * time) : (foot?.impact ?? 0) * 0.155),
      -0.91 * Math.sin(lean),
    )
    bounce.position.y = 0.014 * Math.sin(2.6 * time) + Math.abs(sway) * 0.055
    const cupped = wish ? closeUp : 0
    wish?.(time, cupped)
    head.rotation.x = -0.073 + 0.02 * Math.cos(time * 1.94) + 0.106 * cupped
    head.rotation.y = 0.084 * Math.sin(1.62 * time) - 0.41 * turn * wind
    head.rotation.z = 0.041 * Math.cos(1.47 * time)
    head.rotation.x -= stroke * 0.89
    if (swimming) bounce.rotation.z = 0.12 * Math.sin(time * 6)
    pose(time, step, !!walk, sitting, mode !== 'Walk', cupped, drop, foot, diving)
    expression(time, wind, turn, cupped)
    tail.visible = !sitting && !swimming
    shadow.visible &&= !sitting && drop === undefined
    tail.rotation.y = Math.sin(2.9 * time) * 0.28 - wind * 0.61 + turn * 0.23
    tail.rotation.z = 0.08 * Math.sin(time * 3.24) - (raisedTail ? 0.26 : 0)
  }
  return { body, update, dispose: () => disposeModel(body) }
}
// Keep these two transforms stable while changing clothes, including on rides.
export function avatar(look = life.look, density = 0.24) {
  const body = new T.Group(),
    rider = joint(body, 0, 0, 0)
  let current = model(look, density)
  rider.add(current.body)
  return {
    body,
    rider,
    dispose: () => current.dispose(),
    wear() {
      current.dispose()
      current = model(life.look, density)
      rider.add(current.body)
    },
    update(...args: Parameters<typeof current.update>) {
      current.update(...args)
    },
  }
}
