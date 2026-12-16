import * as T from 'three'

export function dice(seed: number) {
  let state = seed | 0
  return () => ((state = (Math.imul(state, 1664525) + 1013904223) | 0) >>> 0) / 4294967296
}

export function texture(size: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  draw(canvas.getContext('2d')!)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.anisotropy = 8
  return map
}

export function paving(asphalt = false) {
  const random = dice(143)
  const map = texture(512, (c) => {
    c.fillStyle = asphalt ? '#70767e' : '#c4bcae'
    c.fillRect(0, 0, 512, 512)
    if (asphalt) {
      c.fillStyle = '#595e6a'
      for (const x of [0, 490]) c.fillRect(x, 0, 22, 512)
      c.fillStyle = '#edead7'
      for (const x of [26, 479]) c.fillRect(x, 0, 7, 512)
      c.fillRect(251, 82, 10, 196)
    } else {
      for (let j = 0; j < 8; j++) {
        c.fillStyle = j % 2 ? '#ddd4c7' : '#d5cec4'
        c.fillRect(0, j * 64 + 1, 512, 62)
        for (const x of [2, 500]) {
          c.fillStyle = '#f5f1e7'
          c.fillRect(x, j * 64, 10, 63)
        }
      }
    }
    for (let i = 0; i < 65000; i++) {
      c.fillStyle = random() < 0.5 ? '#201c2511' : '#fffdf41a'
      c.fillRect(random() * 512, random() * 512, random() * 2.5, random() * 2.5)
    }
  })
  map.repeat.y = 1 / (asphalt ? 6 : 9.6)
  return map
}

export function lawn(width: number) {
  const map = texture(512, (c) => {
    const random = dice(43)
    c.fillStyle = '#86ab50'
    c.fillRect(0, 0, 512, 512)
    for (let i = 0; i < 2600; i++) {
      c.fillStyle = random() > 0.5 ? '#fbeb7044' : '#277f585e'
      c.beginPath()
      c.ellipse(random() * 512, random() * 512, 2 + random() * 9, 1 + random() * 2, random() - 0.9, 0, 7)
      c.fill()
    }
  })
  map.repeat.setScalar(Math.round(width / 6))
  return map
}

export function trackBed() {
  const map = texture(256, (c) => {
    c.fillStyle = '#a49b90'
    c.fillRect(0, 0, 256, 256)
    const rand = dice(6)
    for (let j = 0; j < 3200; j++) {
      c.fillStyle = rand() > 0.5 ? '#817976' : '#bfbab1'
      c.fillRect(rand() * 256, rand() * 256, 5, 5)
    }
    for (let y = 0; y < 256; y += 64) {
      c.fillStyle = '#735749'
      c.fillRect(28, y + 20, 200, 23)
    }
    for (const x of [73, 183]) {
      c.fillStyle = '#474750'
      c.fillRect(x - 6, 0, 12, 256)
      c.fillStyle = '#d3d7de'
      c.fillRect(x - 4, 0, 7, 256)
    }
  })
  map.repeat.y = 0.25
  return map
}

export function facade() {
  const map = texture(256, (c) => {
    c.fillStyle = '#ebdfcf'
    c.fillRect(0, 0, 256, 256)
    c.fillStyle = '#bfae9e'
    c.fillRect(0, 234, 256, 22)
    c.fillRect(53, 48, 150, 145)
    c.fillStyle = '#fff8dc'
    c.fillRect(56, 44, 144, 144)
    c.fillRect(42, 174, 172, 16)
    c.fillStyle = '#52788b'
    for (const x of [65, 132]) for (const y of [53, 114]) c.fillRect(x, y, 59, 53)
  })
  map.repeat.set(1 / 3.4, 1 / 3.3)
  return map
}
