import * as T from 'three'
import type { Foot } from './foot'
import { dice, texture } from './art'
import {
  cream,
  gold,
  joint,
  loft,
  oval,
  shade,
  sweep,
  colour,
  furSurface,
  groom,
  part,
  surface,
  smooth,
  type CrossSection,
} from './sculpt'
import type { Look } from './life'

// The weave runs around the sleeve and skirt. Embroidery has its own yarn
// colour, so it stays gold when a player changes the fabric underneath.
const weave = texture(512, (c) => {
  const random = dice(813)
  c.fillStyle = '#fafafa'
  c.fillRect(0, 0, 512, 512)
  for (let i = 0; i < 512; i++) {
    c.fillStyle = i % 3 ? '#44444411' : '#14141429'
    c.fillRect(i, 0, 1, 512)
    c.fillRect(0, i, 512, 1)
  }
  for (let i = 0; i < 17060; i++) {
    c.fillStyle = random() < 0.5 ? '#3838381e' : '#ffffff8a'
    c.fillRect(random() * 512, random() * 512, random() * 2, random() * 6)
  }
})
const embroidery = texture(1024, (c) => {
  c.fillStyle = '#000'
  c.fillRect(0, 0, 1024, 1024)
  c.strokeStyle = '#d9d9d9'
  c.lineWidth = 2
  function leaf(x: number, y: number, a: number, h: number) {
    c.save()
    c.translate(x, y)
    c.rotate(a)
    c.beginPath()
    c.moveTo(0, 0)
    c.bezierCurveTo(-0.36 * h, -0.4 * h, -0.19 * h, -0.8 * h, 0, -h)
    c.bezierCurveTo(0.19 * h, -0.8 * h, 0.36 * h, -0.4 * h, 0, 0)
    c.moveTo(0, -0.14 * h)
    c.lineTo(0, -0.78 * h)
    c.stroke()
    c.restore()
  }
  for (let i = -1; i < 5; i++)
    for (let j = 0; j < 3; j++) {
      c.save()
      c.translate(110 + 205 * i + 101 * (j % 2), 150 + j * 347)
      c.scale(1, 1.95)
      c.rotate(0.4 + i * 3 + j * 2)
      c.lineWidth = 1.43
      for (let k = 0; k < 7; k++) {
        c.rotate((Math.PI * 2) / 7)
        leaf(0, -8, 0, 31)
        leaf(15, -36, 0.41, 31)
      }
      c.beginPath()
      c.arc(0, 0, 6, 0, 7)
      c.moveTo(73, 0)
      c.arc(0, 0, 73, 0, 4.7)
      c.stroke()
      c.restore()
    }
  for (let i = 0; i < 10; i++) {
    c.fillStyle = i % 3 ? '#000' : '#a99b81'
    c.fillRect(0, 1000 + i * 2, 1024, 2)
  }
})
function cloth(color: string, brocade = false) {
  return new T.MeshStandardMaterial({
    color,
    map: weave,
    roughness: 0.91,
    emissive: brocade ? '#94693d' : '#000',
    emissiveMap: brocade ? embroidery : null,
    emissiveIntensity: 0.54,
    bumpMap: weave,
    bumpScale: 0.00065,
  })
}

// Print the stripes on the fabric so they follow each fold around the waist.
function stripes(color: string) {
  const shirt = cloth('#fff')
  const print = texture(512, (c) => {
    c.fillStyle = cream
    c.fillRect(0, 0, 512, 512)
    c.fillStyle = color
    for (let i = 0; i < 5; i++) c.fillRect(0, 460 - i * 70, 512, 33)
    c.globalCompositeOperation = 'multiply'
    c.drawImage(weave.image, 0, 0)
  })
  print.wrapT = T.ClampToEdgeWrapping
  shirt.map = print
  shirt.addEventListener('dispose', () => print.dispose())
  return shirt
}

function boots(leg: T.Group, shoes: string) {
  // Front-heavy toe box, turned-down cuff and stacked leather sole.
  loft(leg, shoes, [
    [-0.258, 0.092, 0.148, 0.052],
    [-0.222, 0.104, 0.158, 0.053],
    [-0.182, 0.098, 0.151, 0.048],
    [-0.143, 0.09, 0.109, 0.019],
    [-0.098, 0.083, 0.086, 0],
    [-0.043, 0.087, 0.084],
  ])
  loft(leg, shade(shoes, 0.64), [
    [-0.084, 0.085, 0.084],
    [-0.08, 0.097, 0.093],
    [-0.033, 0.096, 0.092],
    [-0.025, 0.089, 0.087],
  ])
  loft(leg, '#613a2c', [
    [-0.295, 0.079, 0.13, 0.051],
    [-0.284, 0.106, 0.159, 0.051],
    [-0.252, 0.108, 0.162, 0.052],
    [-0.247, 0.089, 0.149, 0.054],
  ])
  loft(leg, '#d49b5c', [
    [-0.264, 0.112, 0.169, 0.052],
    [-0.247, 0.111, 0.168, 0.052],
  ])
  for (let i = 0; i < 2; i++) {
    const y = -0.123 - i * 0.024,
      z = 0.096 + i * 0.036
    sweep(leg, '#ecbf85', [
      [-0.06, y, z - 0.009, 0.008],
      [0, y - 0.006, z + 0.025, 0.008],
      [0.06, y, z - 0.009, 0.008],
    ])
  }
}

function bow(parent: T.Group, color: string, x: number, y: number, z: number) {
  const knot = joint(parent, x, y, z)
  for (const s of [-1, 1]) {
    oval(knot, color, s * 0.073, 0.014, 0, 0.069, 0.041, 0.026).rotation.z = s * 0.36
    sweep(
      knot,
      color,
      [
        [0, 0, 0, 0.017],
        [s * 0.031, -0.042, 0, 0.026],
        [s * 0.062, -0.101, 0.014, 0.019],
      ],
      0.52,
    )
  }
  oval(knot, shade(color, 0.82), 0, 0, 0.016, 0.033, 0.034, 0.03)
}

function jacket(parent: T.Group, look: Look, density: number) {
  const { outfit, cloth: color } = look
  const robe = outfit === 'Robe',
    dress = outfit === 'Dress',
    sailor = outfit === 'Sailor'
  const clothColor = cloth(color, robe)
  const trim = cloth(shade(color, 0.56)),
    light = cloth(cream)
  // A tapered neck remains visible in the open V of the robe.
  const neck = part(
    parent,
    surface(48, 18, (u, v) => {
      const a = (u - 0.5) * 2 * Math.PI,
        w = 0.15 + 0.121 * (v - 0.55) ** 2
      const tint = colour(look.fur)
        .lerp(colour(cream), smooth(Math.cos(a), 0.24, 0.8))
        .multiplyScalar(1 - 0.46 * v * v)
      return [w * Math.sin(a), 1.098 + v * 0.39, 0.025 + w * Math.cos(a), tint]
    }),
    furSurface,
  )
  groom(neck, Math.floor(2600 * density), (p, _n, d) => {
    d.set(0, -1, 0.07)
    return 0.029 * smooth(p.y, robe ? 1.17 : 1.25, 1.321)
  })
  const skirt: CrossSection[] = dress
    ? [
        [0.401, 0.37, 0.317],
        [0.43, 0.395, 0.33],
        [0.511, 0.348, 0.297],
      ]
    : robe
      ? [
          [0.381, 0.293, 0.254],
          [0.411, 0.308, 0.263],
          [0.552, 0.293, 0.245],
        ]
      : [
          [0.524, 0.243, 0.193],
          [0.539, 0.281, 0.226],
          [0.622, 0.282, 0.222],
        ]
  loft(
    parent,
    sailor ? stripes(color) : clothColor,
    [
      ...skirt,
      [0.721, 0.263, 0.212],
      [0.836, 0.236, 0.184],
      [0.974, 0.24, 0.173],
      [1.116, 0.267, 0.186],
      [1.196, 0.276, 0.154],
      [1.241, 0.181, 0.121],
      [1.242, 0.096, 0.085],
    ],
    dress ? 0.033 : 0.025,
  )
  if (robe) {
    // Lapels run across the chest at two different depths.
    for (const s of [-1, 1]) {
      const end = s === 1 ? 0.002 : 0.132,
        rise = s === 1 ? 0.115 : 0
      sweep(
        parent,
        light,
        [
          [s * 0.132, 1.312, -0.051, 0.046],
          [s * 0.157, 1.274, 0.099, 0.043],
          [s * 0.081, 1.151, 0.175, 0.043],
          [0, 1.047, 0.185, 0.039],
        ],
        0.71,
      )
      sweep(
        parent,
        clothColor,
        [
          [s * 0.147, 1.319, -0.084, 0.063],
          [s * 0.181, 1.254, 0.089, 0.064],
          [s * 0.118, 1.139, 0.172, 0.057],
          [s * 0.051, 1.035, 0.2, 0.056],
          [-s * end, 0.865 + rise, 0.142, 0.043],
        ],
        0.59,
      )
    }
    sweep(parent, clothColor, [
      [-0.172, 1.289, 0.044, 0.059],
      [-0.151, 1.316, -0.106, 0.066],
      [0, 1.322, -0.164, 0.06],
      [0.151, 1.316, -0.106, 0.066],
      [0.172, 1.289, 0.044, 0.059],
    ])
    loft(parent, cloth('#849c55'), [
      [0.739, 0.259, 0.221],
      [0.753, 0.276, 0.227],
      [0.798, 0.269, 0.228],
      [0.851, 0.262, 0.217],
      [0.913, 0.259, 0.215],
      [0.928, 0.242, 0.194],
    ])
    for (const y of [0.767, 0.889])
      loft(parent, '#bbbd6e', [
        [y, 0.276, 0.228],
        [y + 0.009, 0.276, 0.227],
      ])
    loft(parent, '#693868', [
      [0.801, 0.27, 0.23],
      [0.81, 0.281, 0.237],
      [0.833, 0.278, 0.236],
      [0.841, 0.271, 0.227],
    ])
    bow(parent, '#833e72', 0.071, 0.82, 0.231)
    bow(parent, '#99a85e', 0, 0.84, -0.231)
  } else if (dress) {
    loft(
      parent,
      light,
      [
        [0.395, 0.391, 0.332],
        [0.416, 0.413, 0.351],
        [0.449, 0.416, 0.351],
      ],
      0.023,
    )
    loft(parent, trim, [
      [0.758, 0.269, 0.218],
      [0.842, 0.249, 0.198],
    ])
    bow(parent, gold, 0, 0.801, 0.218)
    for (const s of [-1, 1])
      oval(parent, cream, s * 0.093, 1.19, 0.128, 0.106, 0.077, 0.061).rotation.z = s * 0.32
    for (let i = 0; i < 3; i++) oval(parent, cream, 0, 0.929 + 0.076 * i, 0.182, 0.015, 0.015, 0.009)
  } else {
    if (!sailor) {
      loft(parent, trim, [
        [0.534, 0.277, 0.225],
        [0.562, 0.29, 0.232],
      ])
      for (const s of [-1, 1]) {
        sweep(parent, trim, [
          [s * 0.158, 0.687, 0.179, 0.018],
          [s * 0.195, 0.75, 0.148, 0.019],
          [s * 0.219, 0.786, 0.113, 0.018],
        ])
        for (let i = 0; i < 3; i++)
          oval(parent, gold, s * 0.078, 0.64 + i * 0.167, [0.221, 0.187, 0.171][i], 0.021, 0.022, 0.015)
      }
    }
    const scarf = sailor ? '#bc392d' : '#ed9228'
    loft(parent, cloth(scarf), [
      [1.129, 0.137, 0.15],
      [1.171, 0.223, 0.19],
      [1.209, 0.242, 0.221],
      [1.267, 0.213, 0.204],
      [1.305, 0.188, 0.169],
    ])
    sweep(parent, shade(scarf, 1.31), [
      [-0.205, 1.241, 0.074, 0.02],
      [-0.066, 1.204, 0.207, 0.02],
      [0.076, 1.21, 0.202, 0.023],
      [0.192, 1.243, 0.111, 0.021],
    ])
    oval(parent, scarf, 0.128, 1.183, 0.174, 0.065, 0.067, 0.065)
    sweep(
      parent,
      scarf,
      [
        [0.132, 1.17, 0.175, 0.029],
        [0.143, 1.087, 0.185, 0.053],
        [0.207, 0.953, 0.152, 0.011],
      ],
      0.54,
    )
  }
  const paw = ['Polar bear', 'Dog'].includes(look.animal)
    ? cream
    : look.animal === 'Penguin'
      ? look.fur
      : '#492820'
  return (s: number) => {
    const shoulder = joint(parent, s * 0.241, 1.155, 0)
    shoulder.rotation.z = s * (robe ? 0.343 : 0.257)
    const elbow = joint(shoulder, 0, -0.24, 0)
    elbow.rotation.z = -s * 0.08
    loft(
      shoulder,
      clothColor,
      [
        [-0.301, 0.084, 0.099],
        [-0.216, 0.097, 0.11],
        [-0.104, 0.101, 0.117],
        [-0.014, 0.102, 0.119],
        [0.062, 0.081, 0.092],
        [0.086, 0.002, 0.002],
      ],
      0.027,
    )
    if (robe) {
      loft(
        elbow,
        clothColor,
        [
          [-0.276, 0.139, 0.166, -0.022],
          [-0.271, 0.156, 0.178, -0.023],
          [-0.2, 0.15, 0.17, -0.024],
          [-0.062, 0.128, 0.141, -0.016],
          [0.056, 0.101, 0.118],
          [0.106, 0.036, 0.06],
        ],
        0.06,
      )
      loft(elbow, trim, [
        [-0.273, 0.018, 0.018, 0],
        [-0.278, 0.106, 0.121, 0],
        [-0.282, 0.156, 0.182, -0.024],
        [-0.271, 0.164, 0.191, -0.024],
        [-0.246, 0.16, 0.186, -0.023],
      ])
    } else {
      loft(elbow, clothColor, [
        [-0.229, 0.082, 0.084],
        [-0.116, 0.092, 0.097],
        [0.036, 0.094, 0.101],
        [0.081, 0.063, 0.072],
      ])
      loft(elbow, sailor || dress ? light : trim, [
        [-0.24, 0.004, 0.005],
        [-0.247, 0.081, 0.085],
        [-0.24, 0.093, 0.097],
        [-0.189, 0.097, 0.102],
        [-0.181, 0.084, 0.088],
      ])
    }
    const hand = joint(elbow, 0, robe ? -0.31 : -0.266, 0.016)
    hand.rotation.z = -s * 0.159
    oval(hand, paw, 0, -0.018, 0, 0.069, 0.099, 0.079)
    oval(hand, paw, -s * 0.048, -0.025, 0.059, 0.036, 0.069, 0.038).rotation.z = -s * 0.25
    for (let j = 0; j < 3; j++)
      oval(hand, paw, 0, -0.092 + (j - 1) ** 2 * 0.012, (j - 1) * 0.043, 0.048, 0.056, 0.034)
    const up = new T.Vector3(0.61 * s, 0.036, -0.79).normalize()
    const across = new T.Vector3(0, -s, 0)
    const thumb = across.clone().cross(up).normalize()
    across.crossVectors(up, thumb)
    const hold = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(across, up, thumb))
    return { shoulder, elbow, hold, hand }
  }
}

export function dressBody(body: T.Group, torso: T.Group, look: Look, density: number) {
  const sleeve = jacket(torso, look, density)
  const legs = [-1, 1].map((s) => {
    const leg = joint(body, s * 0.127, 0.578, 0)
    const knee = joint(leg, 0, -0.287, 0)
    const denim = cloth('#314467')
    loft(leg, denim, [
      [-0.321, 0.089, 0.094],
      [-0.244, 0.096, 0.098],
      [-0.115, 0.111, 0.126],
      [0.08, 0.113, 0.127],
    ])
    oval(knee, denim, 0, 0.016, 0, 0.094, 0.13, 0.101)
    boots(knee, look.shoes)
    return { leg, knee, s, ...sleeve(s) }
  })
  const target = new T.Quaternion()
  return (
    time: number,
    phase: number,
    moving: boolean,
    sitting: boolean,
    riding: boolean,
    cupped: number,
    drop?: number,
    foot?: Foot,
    diving = false,
  ) => {
    for (const { leg, knee, s, shoulder, elbow, hold, hand } of legs) {
      const swing = moving ? Math.sin(phase) * s : 0
      leg.rotation.x = sitting ? -1.51 : swing * 0.65 - (moving ? 0.121 : 0)
      leg.position.y = sitting ? 0.446 : 0.578
      knee.rotation.x = sitting ? 1.19 : moving ? 0.49 * Math.max(0, -s * Math.cos(phase)) : 0
      shoulder.rotation.x = riding
        ? -0.76
        : sitting
          ? -0.51
          : -swing * 0.48 + 0.083 + 0.027 * Math.cos(time * 2 + s)
      shoulder.rotation.x = T.MathUtils.lerp(shoulder.rotation.x, -0.62, cupped)
      elbow.rotation.set(
        riding ? -0.47 : sitting ? -0.66 : -0.356 + 0.105 * swing + 0.06 * Math.sin(time * 2 + s),
        0,
        -s * 0.08,
      )
      if (cupped > 0) {
        target.copy(shoulder.quaternion).invert().multiply(hold)
        elbow.quaternion.slerp(target, cupped)
      }
      shoulder.rotation.z = s * (look.outfit === 'Robe' ? 0.343 : 0.257)
      if (drop !== undefined) {
        const open = T.MathUtils.smoothstep(drop, 0.19, 0.41)
        const airborne = diving ? 1 : 1 - T.MathUtils.smoothstep(drop, 0.83, 1)
        shoulder.rotation.z = s * T.MathUtils.lerp(0.257, 1.44 + 0.91 * open, airborne)
        shoulder.rotation.x *= 1 - airborne
        knee.rotation.x = 0.59 * airborne
        leg.rotation.x = airborne * (0.35 - 0.81 * open)
        if (diving) {
          shoulder.rotation.z = s * (1.46 + open * 1.48)
          elbow.rotation.x = -0.14
          leg.rotation.x = knee.rotation.x = 0.24 * (1 - open)
        }
      } else if (foot?.swimming) {
        const phase = time * (moving ? 6.4 : 2.48) + (s > 0 ? 0 : Math.PI)
        shoulder.rotation.x = moving ? -phase : -0.63 + 0.51 * Math.sin(phase)
        shoulder.rotation.z = s * (moving ? 0.49 : 1.02 + 0.23 * Math.cos(phase))
        elbow.rotation.x = -0.54 - 0.33 * Math.cos(phase)
        leg.rotation.x = 0.5 + 0.32 * Math.sin(phase)
        knee.rotation.x = 0.35 + 0.3 * Math.cos(phase)
      } else if (foot?.airborne) {
        const tuck = foot.flip ? 1 : 0
        leg.rotation.x = -0.65 - 0.66 * s - 0.5 * tuck
        knee.rotation.x = 1.17 - 0.28 * s + 0.34 * tuck
        shoulder.rotation.x = s * 0.87 - 0.46
        shoulder.rotation.z = s * (1.18 - 0.64 * tuck)
      } else if (foot?.impact) {
        leg.rotation.x -= 0.66 * foot.impact
        knee.rotation.x += 1.32 * foot.impact
      }
      hand.rotation.z = -s * (0.159 + 0.228 * cupped)
      hand.position.y = look.outfit === 'Robe' ? -0.31 - 0.019 * cupped : -0.266
    }
  }
}
