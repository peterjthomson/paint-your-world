import { parkTile } from './parks'
import { dice } from './art'
import type { Batch } from './landscape'
import {
  cell,
  directions,
  finishes,
  index,
  outdoor,
  point,
  road,
  roofs,
  storey,
  unit,
  type Plot,
} from './plot'

const ivory = '#fff1cf',
  wood = '#774430',
  slate = '#44415a',
  gilt = '#ffc957',
  stone = '#d9bca2'
const half = unit / 2
const foliage = ['#417351', '#508641', '#87a638', '#df762e', '#e0a638']
const flowers = ['#ff6965', '#ffae25', '#fffbed', '#df6897', '#9681ff']

// The batch origin is the base of the current plant or wall, facing +Z.
function plant(b: Batch, seed: number, scale = 1) {
  const r = dice(seed)
  const add = b.add.bind(b)
  const h = scale * (3.35 + 2.1 * r()),
    colour = foliage[Math.floor(r() * foliage.length)]
  const tall = r() > 0.63,
    w = tall ? h * 0.39 : h * 0.75
  add('trunk', wood, 0, h * 0.27, 0, 0.133 * h, h * 0.58, 0.14 * h)
  for (let j = 0; j < 5; j++) {
    const a = j * 2.4,
      y = h * (0.43 + j * 0.108),
      span = w * (1 - j * 0.081)
    const x = Math.cos(a) * w * 0.196,
      z = Math.sin(a) * w * 0.196
    add('leaf', colour, x, y, z, span, h * 0.41, span * 0.95, 0.27 * Math.sin(a), a)
    add(
      'crown',
      j === 4 && colour === '#417351' ? '#a5ac35' : colour,
      x,
      y + h * 0.066,
      z,
      span * 1.19,
      h * 0.38,
      span * 1.14,
      0.09,
      a,
    )
  }
}

function bouquet(b: Batch, seed: number, x: number, y: number, z: number, s: number) {
  const r = dice(seed),
    add = b.add.bind(b)
  const colour = flowers[Math.floor(r() * flowers.length)]
  add('leaf', '#497740', x, y + 0.26 * s, z, 1.33 * s, 0.87 * s, 1.14 * s)
  add('blades', '#7fa545', x, y, z, 1.9 * s, 1.63 * s, 1.57 * s)
  for (let j = 0; j < 8; j++) {
    const a = j * 2.4,
      f = 0.32 + r() * 0.22
    add(
      'flower',
      j % 4 ? colour : '#fff0c8',
      x + s * f * Math.cos(a),
      y + s * (0.56 + r() * 0.28),
      z + s * f * Math.sin(a),
      s * 0.394,
      s * 0.39,
      s * 0.39,
      0.4 * r(),
      -a + 1.57,
    )
  }
}

function windowBay(b: Batch, y: number, seed: number, trim: string, door = false, round = false) {
  const add = b.add.bind(b)
  const h = door ? 2.32 : 1.48,
    w = door ? 1.46 : round ? 0.79 : 1.07
  const z = round ? -0.066 : 0
  const colour = seed % 3 === 0 ? '#ffcb67' : '#35536a'
  add('arch', wood, 0, y, z + 0.06, w + 0.22, h + 0.18, 0.16)
  add('arch', ivory, 0, y, z + 0.144, w + 0.091, h + 0.098, 0.086)
  add(door ? 'arch' : 'litWindow', door ? trim : colour, 0, y, z + 0.206, w - 0.033, h - 0.045, 0.062)
  if (door) {
    add('arch', slate, 0, y + 0.499, z + 0.244, 0.92, 0.89, 0.047)
    add('litWindow', '#fcbc5c', 0, y + 0.512, z + 0.272, 0.76, 0.703, 0.034)
    add('box', wood, 0, y + 0.515, z + 0.314, 0.067, 0.731, 0.053)
    add('box', wood, 0, y + 0.449, z + 0.318, 0.806, 0.065, 0.05)
    add('round', gilt, 0.431, y - 0.204, z + 0.313, 0.14, 0.152, 0.142)
    add('stone', '#dcbe99', 0, 0.097, z + 0.33, 1.83, 0.21, 0.81)
    return
  }
  add('box', ivory, 0, y, z + 0.266, 0.069, h - 0.098, 0.065)
  add('box', ivory, 0, y + 0.06, z + 0.266, w, 0.062, 0.065)
  add('box', ivory, 0, y - h / 2 - 0.081, z + 0.17, w + 0.41, 0.133, 0.46)
  if (round) return
  for (const s of [-1, 1]) {
    add('box', trim, s * 0.825, y - 0.067, 0.069, 0.35, 1.374, 0.15)
    for (const dy of [-0.46, 0.464]) add('box', wood, s * 0.825, y + dy, 0.145, 0.34, 0.09, 0.043)
  }
  if (seed % 3 !== 1) {
    add('box', '#ad5839', 0, y - 0.94, 0.33, 1.47, 0.312, 0.42)
    for (const x of [-0.455, 0, 0.455]) bouquet(b, seed + Math.round(x * 8), x, y - 0.804, 0.411, 0.41)
  }
}

export function turret(b: Batch, high: number, style: number, seed: number) {
  const add = b.add.bind(b)
  const { roof, trim } = finishes[style]
  const h = high * storey + 0.73
  add('round', '#ead0ab', 0, h / 2, 0, 3.56, h, 3.56)
  add('round', '#a8897b', 0, -0.675, 0, 3.88, 2.65, 3.88)
  for (let i = 1; i <= high; i++)
    add('round', i === high ? wood : stone, 0, i * storey + 0.32, 0, 3.71, 0.184, 3.71)
  add('round', ivory, 0, h - 0.193, 0, 3.9, 0.337, 3.9)
  for (let j = 0; j < 20; j++) {
    const a = (j * Math.PI) / 10
    add('box', wood, 1.88 * Math.sin(a), h - 0.41, 1.88 * Math.cos(a), 0.201, 0.381, 0.325, 0, a)
  }
  const rise = 3.63
  add('spire', roof, 0, h + rise * 0.5, 0, 4.68, rise, 4.68)
  add('round', wood, 0, h, 0, 4.61, 0.116, 4.61)
  // Shallow flared bands catch the light like layered slate shingles.
  for (const [y, d] of [
    [0.092, 4.17],
    [0.273, 2.93],
    [0.433, 2.02],
    [0.574, 1.4],
  ])
    add('round', roof, 0, h + y * rise, 0, d, 0.106, d)

  add('ball', gilt, 0, h + rise - 0.016, 0, 0.353, 0.432, 0.353)
  add('round', wood, 0, h + rise + 0.522, 0, 0.077, 1.336, 0.077)
  add('gable', seed % 2 ? '#ee5c40' : trim, 0.617, h + rise + 0.86, 0, 0.698, 1.229, 0.066, -Math.PI / 2)
}

function roofRun(b: Batch, run: ReturnType<typeof roofs>[number], level: number, owner: string) {
  const { x, z, w, d, height, style } = run
  const cx = (x + (w - 1) * 0.5) * unit,
    cz = (z + (d - 1) * 0.5) * unit
  const angle = w > d ? Math.PI / 2 : 0,
    base = level + height * storey
  const width = Math.min(w, d) * unit,
    depth = Math.max(w, d) * unit
  const { roof, wall, trim } = finishes[style]
  const rise = Math.min(4.4, width * 0.479 + 0.32),
    pitch = Math.atan2(rise, width * 0.5)
  const slope = Math.hypot(width * 0.5, rise) + 0.44
  const add = b.add.bind(b)
  b.start(owner, cx, base, cz, angle)
  add('gable', wall, 0, rise / 2, 0, width, rise, depth)
  add('box', wood, 0, -0.083, 0, width + 0.25, 0.222, depth + 0.25)
  for (const s of [-1, 1]) {
    const side = s * Math.cos(pitch) * slope * 0.5,
      y = rise - Math.sin(pitch) * slope * 0.5
    add('tile', roof, side, y, 0, slope + 0.11, 0.237, depth + 0.793, -s * pitch)
    add('box', wood, side, y - 0.128, 0, slope, 0.12, depth + 0.693, -s * pitch)
    for (const f of [-1, 1]) {
      add('box', ivory, side, y - 0.071, f * (depth * 0.5 + 0.405), slope + 0.124, 0.181, 0.15, -s * pitch)
      add('box', roof, side, y + 0.044, f * (depth * 0.5 + 0.427), slope + 0.173, 0.099, 0.178, -s * pitch)
    }
  }
  add('rounded', roof, 0, rise + 0.059, 0, 0.28, 0.295, depth + 0.98)
  for (const s of [-1, 1]) {
    add('box', wood, 0, rise * 0.45, s * (depth * 0.5 + 0.05), 0.157, rise * 0.899, 0.144)
    add('arch', wood, 0, rise * 0.384, s * (depth * 0.5 + 0.144), 0.8, 0.85, 0.108)
    add('litWindow', '#ffc26b', 0, rise * 0.381, s * (depth * 0.5 + 0.21), 0.59, 0.644, 0.061)
    add('box', ivory, 0, rise * 0.38, s * (depth * 0.5 + 0.26), 0.061, 0.667, 0.052)
  }
  if (depth > 4 || (x + z) % 3 === 0) {
    const offset = -depth * 0.289
    add('box', '#ad6446', width * 0.124, rise * 0.86, offset, 0.75, rise * 0.744 + 1.21, 0.932)
    add('box', ivory, width * 0.124, rise * 1.232 + 0.48, offset, 0.89, 0.195, 1.13)
    for (const t of [-0.217, 0.217])
      add('round', '#773e31', width * 0.124, rise * 1.232 + 0.796, offset + t, 0.31, 0.54, 0.307)
  }
  if (width < 5) return
  // Dormers project out of both planes of a deep roof.
  for (const s of [-1, 1])
    for (let i = 0; i < Math.round(depth / 5); i++) {
      const shift = depth * ((i + 0.5) / Math.round(depth / 5) - 0.5)
      b.start(
        owner,
        cx + s * width * 0.331 * Math.cos(angle) + shift * Math.sin(angle),
        base + rise * 0.3,
        cz - s * width * 0.331 * Math.sin(angle) + shift * Math.cos(angle),
        angle + (s * Math.PI) / 2,
      )
      add('box', wall, 0, 0.563, -0.668, 1.37, 1.49, 1.56)
      add('gable', wall, 0, 1.61, -0.668, 1.37, 0.61, 1.56)
      add('arch', trim, 0, 0.764, 0.147, 0.89, 0.998, 0.148)
      add('litWindow', '#ffd57a', 0, 0.762, 0.221, 0.684, 0.827, 0.072)
      add('box', ivory, 0, 0.76, 0.266, 0.065, 0.859, 0.05)
      for (const sign of [-1, 1])
        add('tile', roof, sign * 0.41, 1.583, -0.652, 1.189, 0.157, 1.982, -sign * 0.719)
    }
}

function rampart(b: Batch, gate: boolean, alongX: boolean, h: number) {
  const add = b.add.bind(b)
  if (gate) {
    for (const s of [-1, 1]) {
      add('box', wood, 0, 2.459, s * 0.481, 2.63, 0.127, 0.096)
      add('arch', '#996041', 0, 2.52, s * 0.56, 0.57, 0.651, 0.112)
      add('ball', gilt, 0, 2.51, s * 0.65, 0.29, 0.296, 0.13)
    }
    for (const s of [-1, 1]) {
      add('stone', stone, s * 1.286, 1.31, 0, 0.704, 2.62, 0.972)
      add('stone', ivory, s * 0.992, 2.082, 0, 0.752, 0.524, 0.927, -s * 0.65)
    }
    add('box', stone, 0, 2.34 + (h - 2.34) / 2, 0, unit, h - 2.34, 0.91)
  } else {
    add('box', stone, 0, (h - 1.6) * 0.5, 0, unit, h + 1.6, 0.81)
    add('box', '#b39182', 0, 0.226, 0, unit, 0.451, 0.99)
    for (const u of [-1, 1]) add('box', '#695047', u * 0.63, h - 0.691, 0, 0.126, 0.655, 0.85)
  }
  add('box', ivory, 0, h, 0, unit, 0.203, 0.976)
  for (const v of [-1, 0, 1]) add('stone', stone, (v * unit) / 3, h + 0.344, 0, 0.634, 0.551, 0.866)
  if (!alongX && !gate) add('stone', '#ccaa8e', 0, h / 2, 0, 1.019, h, 1.024)
}

function pathTile(b: Batch, neighbours: boolean[], seed: number) {
  const add = b.add.bind(b),
    r = dice(seed)
  add('rounded', '#d9b689', 0, 0.014, 0, 1.96, 0.072, 1.96)
  for (let i = 0; i < 4; i++) {
    const [x, z] = directions[i]
    if (neighbours[i])
      add('box', '#d9b689', x * 1.21, 0.016, z * 1.21, x ? 0.81 : 1.85, 0.065, z ? 0.81 : 1.85)
  }
  for (let j = -2; j <= 2; j++)
    for (let k = -2; k <= 2; k++) {
      if (
        Math.abs(j) + Math.abs(k) >= 4 ||
        (j === 2 && !neighbours[1]) ||
        (j === -2 && !neighbours[3]) ||
        (k === 2 && !neighbours[0]) ||
        (k === -2 && !neighbours[2])
      )
        continue
      add(
        'stone',
        r() < 0.5 ? '#ffe0ad' : '#eed0a9',
        j * 0.642,
        0.056 + r() * 0.027,
        k * 0.642,
        0.557 + r() * 0.078,
        0.067,
        0.546 + r() * 0.07,
        0,
        r() * 0.21 - 0.102,
      )
    }
}

export function model(b: Batch, plot: Plot, ground: (x: number, z: number) => number, prefix: string) {
  const add = b.add.bind(b)
  const runs = roofs(plot)
  // A new hall gets a single front door. Drawing paths takes over the
  // choice of entrances, including on the back and sides.
  const entries = new Set<string>()
  const levels = new Map<string, number>()
  for (const { x, z, w, d } of runs) {
    // Keep a continuous ridge as terrain falls away under a wing.
    const base = ground(x + (w - 1) / 2, z + (d - 1) / 2)
    for (let i = x; i < x + w; i++) for (let j = z; j < z + d; j++) levels.set(index(i, j), base)
    let served = false
    for (let u = x; u < x + w; u++) served ||= road(cell(plot, u, z - 1)) || road(cell(plot, u, z + d))
    for (let v = z; v < z + d; v++) served ||= road(cell(plot, x - 1, v)) || road(cell(plot, x + w, v))
    if (!served) entries.add(index(x + Math.floor((w - 1) / 2), z + d - 1))
  }
  plot.forEach((c, i) => {
    if (!c) return
    const { x, z } = point(i),
      px = x * unit,
      pz = z * unit
    const near = directions.map(([dx, dz]) => cell(plot, x + dx, z + dz))
    const seed = Math.abs(x * 71561 + z * 7919 + 67)
    const base = levels.get(i) ?? ground(x, z)
    const { wall, trim } = finishes[c.style]
    const h = c.height * storey
    b.start(prefix + i, px, base, pz)
    if (road(c))
      pathTile(
        b,
        near.map((n) => road(n) || (n && outdoor(n.kind)) || n?.kind === 'House' || n?.kind === 'Tower'),
        seed,
      )
    switch (c.kind) {
      case 'House':
        add('boards', wall, 0, (h - 2) / 2, 0, unit, h + 2, unit)
        add('box', '#ae8b77', 0, 0.259, 0, unit + 0.085, 0.518, unit + 0.085)
        break
      case 'Tower':
        turret(b, c.height, c.style, seed)
        break
      case 'Gate':
      case 'Wall': {
        const link = near.map((n) => n?.kind === 'Wall' || n?.kind === 'Gate' || n?.kind === 'Tower')
        const alongX = link[1] || link[3] || (!(link[0] || link[2]) && !road(near[1]) && !road(near[3]))
        const cross = link[0] || link[2]
        b.start(prefix + i, px, base, pz, alongX ? 0 : Math.PI / 2)
        rampart(b, c.kind === 'Gate', alongX, h)
        if (alongX && cross && c.kind === 'Wall')
          for (const s of [-1, 1])
            if (link[s === 1 ? 0 : 2]) add('box', stone, 0, h / 2, s * 0.8, 0.82, h, 1.6)
        return
      }
      case 'Garden':
      case 'Playground':
        parkTile(b, c, near)
        return
      case 'Tree':
        plant(b, seed, 1.27)
        return
      case 'Flowers':
        for (let j = 0; j < 6; j++)
          bouquet(b, seed + j * 193, ((j % 3) - 1) * 0.941, 0, j < 3 ? -0.54 : 0.54, 1.11)
        return
      default:
        return
    }
    const round = c.kind === 'Tower'
    for (const [side, [dx, dz]] of directions.entries()) {
      const n = near[side]
      const hidden = n?.kind === 'House' || n?.kind === 'Tower' ? n.height : 0
      if (hidden >= c.height) continue
      const off = round ? 1.785 : half
      b.start(prefix + i, px + dx * off, base, pz + dz * off, (side * Math.PI) / 2)
      if (!round)
        for (const sign of [-1, 1]) add('box', wood, sign * (half - 0.073), h * 0.5, 0, 0.15, h, 0.15)
      for (let floor = hidden; floor < c.height; floor++) {
        const y = floor * storey
        if (floor && !round) add('box', wood, 0, y, 0, unit, 0.172, 0.21)
        const door =
          floor === 0 && (road(n) || (side === 0 && !n && (round ? !near.some(road) : entries.has(i))))
        windowBay(b, door ? 1.25 : y + 1.513, seed + side + floor, trim, door, round)
      }
    }
  })
  for (const run of runs) {
    const i = index(run.x, run.z)
    roofRun(b, run, levels.get(i)!, prefix + i)
  }
  return b.meshes()
}
