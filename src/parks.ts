import type { Batch } from './landscape'
import { directions, finishes, outdoor, road, unit, type Cell, type Feature } from './plot'

const timber = '#ab643b',
  cedar = '#75412c',
  cream = '#fff1cf',
  gold = '#ffbf24',
  aqua = '#37c9ce'
const sides = [-1, 1]
const pi = Math.PI
const slideHeight = (t: number) => 1.449 - 1.206 * (t * t * (3 - 2 * t))

// Contact surfaces in local metres. Leave the gaps between beds, under
// the arch and around the equipment open to walkers.
export function parkSurface(feature: Feature, x: number, z: number) {
  const radius = Math.hypot(x, z)
  const side = Math.abs(x)
  let height = 0.085
  switch (feature) {
    case 'Rose arch':
    case 'Veggies & flowers':
    case 'Flowers & veggies':
      if (side > 0.58 && side < 1.5 && Math.abs(z) < 1.37) height = 0.73
      else if (side < 0.5) height = 0.15
      break
    case 'Fountain':
      if (radius < 1.16) height = radius < 0.53 ? 1.21 : 0.53
      break
    case 'Bench':
      if (side < 1 && z > -0.87 && z < -0.17) height = z < -0.65 ? 1.26 : 0.64
      break
    case 'Slide':
      if (Math.abs(z) < 0.46 && x > -1.31 && x < 1.44)
        height = slideHeight(Math.max(0, (x + 0.45) / 1.89)) + 0.06
      break
    case 'Swings':
      if (Math.abs(side - 0.57) < 0.41 && Math.abs(z - (x < 0 ? 0 : 0.66)) < 0.21)
        height = x < 0 ? 0.69 : 0.81
      break
    case 'Seesaw':
      if (side < 1.43 && Math.abs(z) < 0.24) height = 0.86 + x * 0.317
      break
    case 'Trampoline':
      if (radius < 1.42) height = 0.18
      break
  }
  return { height, spring: feature === 'Trampoline' && radius < 1.15 }
}

// Each little garden leaves room for a visitor between the beds.
function garden(b: Batch, feature: Feature, paint: string, petal: string) {
  const add = b.add.bind(b)
  function blooms(x: number, y: number, z: number, radius: number) {
    add('leaf', '#447d42', x, y, z, radius * 1.65, radius, radius * 1.61)
    for (let i = 0; i < 6; i++) {
      const a = i * 2.4
      const size = radius * (i % 2 ? 0.54 : 0.65)
      add(
        'flower',
        i === 0 ? cream : i === 1 ? gold : petal,
        x + Math.sin(a) * radius * 0.52,
        y + radius * 0.49,
        z + Math.cos(a) * radius * 0.52,
        size,
        size,
        size,
        0.24 * Math.cos(a),
        a,
      )
    }
  }
  if (feature === 'Fountain') {
    // A shallow, two-tier stone fountain with a scalloped rim.
    add('round', '#c49c78', 0, 0.18, 0, 2.21, 0.38, 2.21)
    add('round', paint, 0, 0.361, 0, 2.26, 0.107, 2.26)
    add('round', cream, 0, 0.45, 0, 2.34, 0.109, 2.34)
    add('round', aqua, 0, 0.508, 0, 2.04, 0.03, 2.04)
    add('round', cream, 0, 0.78, 0, 0.36, 0.53, 0.36)
    add('round', paint, 0, 1, 0, 0.79, 0.15, 0.79)
    add('round', cream, 0, 1.1, 0, 1.11, 0.11, 1.11)
    add('round', aqua, 0, 1.16, 0, 0.94, 0.031, 0.94)
    add('round', cream, 0, 1.31, 0, 0.15, 0.32, 0.15)
    add('ball', gold, 0, 1.54, 0, 0.27, 0.29, 0.27)
    for (let j = 0; j < 8; j++) {
      const a = (j * pi) / 4
      add('ball', '#b3f5f8', 0.58 * Math.cos(a), 0.88, 0.58 * Math.sin(a), 0.087, 0.74, 0.1, 0.16, -a)
      add('round', '#dfffff', 0.64 * Math.cos(a), 0.53, 0.64 * Math.sin(a), 0.217, 0.034, 0.217)
    }
    for (const x of sides) for (const z of sides) blooms(1.19 * x, 0.24, 1.19 * z, 0.45)
    return
  }
  if (feature === 'Bench') {
    add('stone', '#528846', 0, 0.51, -1.26, 2.84, 0.86, 0.54)
    for (const s of sides) {
      add('box', cedar, s * 0.72, 0.34, -0.49, 0.15, 0.54, 0.49)
      add('box', cedar, s * 0.72, 0.72, -0.77, 0.11, 1.05, 0.12)
      add('round', '#b85031', s * 1.22, 0.29, -0.55, 0.58, 0.43, 0.58)
      add('trunk', timber, s * 1.22, 0.97, -0.55, 0.13, 1.14, 0.13)
      add('leaf', '#659633', s * 1.22, 1.54, -0.55, 0.76, 1.49, 0.76)
      blooms(1.14 * s, 0.32, 0.84, 0.56)
    }
    for (let i = 0; i < 3; i++) {
      add('stone', timber, 0, 0.59, -0.62 + i * 0.178, 1.96, 0.097, 0.16)
      add('stone', paint, 0, 0.807 + i * 0.187, -0.72, 2.05, 0.153, 0.091)
    }
    return
  }
  for (let i = 0; i < 5; i++)
    add(
      'stone',
      i % 2 ? '#f1cea2' : cream,
      ((i % 2) - 0.5) * 0.117,
      0.107,
      (i - 2) * 0.63,
      0.95,
      0.092,
      0.54,
      0,
      0.073 * Math.cos(i * 5),
    )
  for (const s of sides) {
    const x = 1.048 * s
    add('stone', paint, x, 0.213, 0, 0.94, 0.34, 2.76)
    add('box', cedar, x, 0.387, 0, 0.79, 0.061, 2.62)
    // Cedar rails, a lip around the soil and chunky corner posts.
    for (const end of sides) {
      add('box', '#e7a362', x + end * 0.419, 0.39, 0, 0.111, 0.108, 2.71)
      add('box', '#f0b477', x, 0.39, end * 1.324, 0.94, 0.108, 0.11)
      for (const edge of sides) add('stone', timber, x + edge * 0.4, 0.274, end * 1.286, 0.17, 0.432, 0.17)
    }
    if (feature !== 'Rose arch') {
      const vegetables = feature === 'Veggies & flowers' ? s < 0 : s > 0
      for (let j = 0; j < 4; j++) {
        const z = (j - 1.5) * 0.63
        if (!vegetables) {
          const y = j % 2 ? 0.68 : 0.76
          blooms(x, y, z, 0.51)
          add('flower', j % 2 ? gold : petal, x, y + 0.37, z, 0.42, 0.4, 0.42, 0.22 * s, j * 1.7)
        } else if (j % 2 === 0) {
          // Cabbage hearts nestled in a rosette of outer leaves.
          for (let k = 0; k < 5; k++) {
            const a = (k * 2 * pi) / 5
            add(
              'leaf',
              '#50974a',
              x + 0.19 * Math.cos(a),
              0.578,
              z - 0.19 * Math.sin(a),
              0.34,
              0.38,
              0.36,
              -0.61,
              a,
            )
          }
          add('leaf', '#acd457', x, 0.705, z, 0.45, 0.42, 0.43)
        } else {
          for (let k = 0; k < 6; k++) {
            const a = (k * pi) / 3
            add(
              'ball',
              j === 1 ? '#ffa712' : '#ef6822',
              x + 0.143 * Math.cos(a),
              0.623,
              z + 0.143 * Math.sin(a),
              0.36,
              0.47,
              0.36,
            )
          }
          add('trunk', '#458445', x, 0.877, z, 0.1, 0.19, 0.11, 0.32)
          add('leaf', '#6b9d30', x + 0.106, 0.877, z, 0.25, 0.091, 0.15, 0.35)
        }
      }
      continue
    }
    for (const end of sides) {
      blooms(x, 0.679, 0.91 * end, 0.58)
      add('stone', cream, x, 1.21, end * 0.24, 0.121, 1.78, 0.133)
    }
    for (let j = 0; j < 4; j++) {
      add('box', timber, x, 0.67 + j * 0.42, 0, 0.128, 0.09, 0.67)
      blooms(x, 0.73 + j * 0.44, Math.sin(j * 3.8) * 0.15, 0.41)
    }
  }
  if (feature === 'Rose arch')
    for (let i = 0; i <= 10; i++) {
      const angle = (i * pi) / 10,
        x = 1.05 * Math.cos(angle),
        y = 2.02 + 0.85 * Math.sin(angle)
      add('stone', cream, x, y, 0, 0.15, 0.41, 0.65, angle)
      if (i % 2 === 0) blooms(x, y + 0.09, 0, 0.52)
      add('flower', i % 3 ? petal : cream, x, y, 0.36, 0.34, 0.34, 0.34, 0.12)
    }
}

function playground(b: Batch, feature: Feature, paint: string, trim: string) {
  const add = b.add.bind(b)
  if (feature === 'Slide') {
    const x = -0.86
    for (const side of sides) {
      for (const end of sides) add('round', trim, x + end * 0.39, 1.27, side * 0.46, 0.119, 2.43, 0.119)
      add('round', gold, -1.39, 0.86, side * 0.34, 0.086, 1.67, 0.086, -0.137)
      add('box', gold, x, 1.97, side * 0.46, 0.89, 0.095, 0.115)
      for (let j = -1; j <= 1; j++) add('round', gold, x + j * 0.2, 1.74, side * 0.46, 0.058, 0.48, 0.058)
    }
    for (let i = 0; i < 5; i++) add('box', cream, -1.46 + i * 0.034, 0.34 + i * 0.271, 0, 0.23, 0.079, 0.718)
    add('stone', timber, x, 1.429, 0, 0.955, 0.17, 1.11)
    add('tip', paint, x, 2.795, 0, 1.63, 0.661, 1.63)
    add('round', cedar, x, 3.33, 0, 0.057, 0.62, 0.057)
    add('gable', gold, x + 0.23, 3.48, 0, 0.32, 0.48, 0.065, -pi / 2)
    // An eased chute with raised rails and a flat run-out.
    for (let i = 0; i < 9; i++) {
      const t = i / 9,
        dy = slideHeight(t + 1 / 9) - slideHeight(t)
      const angle = Math.atan2(dy, 0.21),
        length = Math.hypot(dy, 0.21) + 0.048
      const px = -0.45 + (i + 0.5) * 0.21,
        y = slideHeight(t) + dy * 0.5
      add('stone', paint, px, y, 0, length, 0.115, 0.82, angle)
      for (const s of sides) add('stone', gold, px, y + 0.085, s * 0.42, length + 0.037, 0.193, 0.1, angle)
    }
  } else if (feature === 'Swings') {
    for (const s of sides) {
      for (const end of sides)
        add('round', paint, 1.24 * s, 1.24, end * 0.515, 0.154, 2.59, 0.154, end * 0.404, pi / 2)
      add('ball', gold, s * 1.24, 2.43, 0, 0.34, 0.34, 0.34)
      const a = s < 0 ? 0 : 0.37
      for (const end of sides)
        add(
          'round',
          cream,
          s * 0.57 + end * 0.317,
          2.441 - 0.91 * Math.cos(a),
          0.91 * Math.sin(a),
          0.046,
          1.82,
          0.046,
          a,
          pi / 2,
        )
      add(
        'stone',
        s < 0 ? gold : paint,
        s * 0.57,
        2.441 - 1.82 * Math.cos(a),
        1.82 * Math.sin(a),
        0.424,
        0.121,
        0.824,
        a,
        pi / 2,
      )
    }
    add('round', trim, 0, 2.44, 0, 0.19, 2.96, 0.19, pi / 2)
  } else if (feature === 'Seesaw') {
    for (const s of sides) {
      add('round', trim, 0, 0.387, s * 0.19, 0.36, 0.77, 0.36)
      add('ball', gold, 0, 0.74, s * 0.305, 0.24, 0.24, 0.24)
      add('stone', paint, s * 1.14, 0.869 + s * 0.36, 0, 0.58, 0.17, 0.59, 0.307)
      add('round', trim, s * 0.79, 1.069 + s * 0.25, 0, 0.093, 0.61, 0.093)
      add('round', gold, s * 0.79, 1.365 + s * 0.25, 0, 0.113, 0.58, 0.113, pi / 2, pi / 2)
      add('round', '#34485b', s * 1.19, 0.157, 0, 0.55, 0.153, 0.55)
    }
    add('stone', gold, 0, 0.752, 0, 2.931, 0.185, 0.342, 0.307)
  } else {
    add('round', trim, 0, 0.106, 0, 2.86, 0.115, 2.86)
    add('round', '#334467', 0, 0.16, 0, 2.39, 0.022, 2.39)
    add('round', gold, 0, 0.176, 0, 0.9, 0.011, 0.9)
    add('round', '#334467', 0, 0.184, 0, 0.713, 0.012, 0.713)
    for (let j = 0; j < 16; j++) {
      const a = (j * pi) / 8
      add(
        'stone',
        j % 2 ? gold : paint,
        1.306 * Math.sin(a),
        0.184,
        1.306 * Math.cos(a),
        0.517,
        0.184,
        0.362,
        0,
        a,
      )
    }
  }
}

export function parkTile(b: Batch, tile: Cell, near: (Cell | null)[]) {
  const { feature, style } = tile
  if (!feature) return
  const { roof, trim } = finishes[style]
  const lawn = tile.kind !== 'Playground'
  const add = b.add.bind(b)
  add('box', lawn ? '#92b759' : '#ebbd7a', 0, -0.417, 0, unit, 1, unit)
  // Only edge the outside. Leave the centre of each side open to paths.
  near.forEach((n, i) => {
    if (road(n) || (n && outdoor(n.kind))) return
    const [x, z] = directions[i]
    for (const sign of sides)
      add(
        'stone',
        lawn ? '#55853a' : timber,
        x * 1.507 + sign * z * 1.063,
        0.13,
        z * 1.507 + sign * x * 1.063,
        x ? 0.185 : 1.063,
        lawn ? 0.245 : 0.147,
        z ? 0.185 : 1.063,
      )
  })
  if (lawn) garden(b, feature, roof, ['#f33c57', '#42cabc', '#898bfa', '#ff9937', '#ed79bc'][style])
  else playground(b, feature, roof, trim)
}
