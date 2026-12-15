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

export function paving() {
  const random = dice(143)
  const map = texture(1024, (c) => {
    c.fillStyle = '#d2af8e'
    c.fillRect(0, 0, 1024, 1024)
    for (let i = 0; i < 16; i++) {
      let x = i % 2 ? 68 : 0
      for (let j = 0; j < 8; j++) {
        const w = j === 7 ? 1024 + (i % 2 ? 68 : 0) - x : 98 + 60 * random()
        const color = 'hsl(' + (29 + random() * 7) + ' 48% ' + (76 + random() * 9) + '%)'
        for (const start of [x, x - 1024]) {
          c.beginPath()
          c.roundRect(start + 1, i * 64 + 1, w - 2, 62, 7 + 10 * random())
          c.fillStyle = color
          c.fill()
          c.strokeStyle = '#fff1ce85'
          c.lineWidth = 2
          c.stroke()
        }
        x += w
      }
    }
    for (let i = 0; i < 2; i++) {
      c.save()
      if (i) {
        c.translate(1024, 0)
        c.scale(-1, 1)
      }
      c.fillStyle = '#ab886b'
      c.fillRect(0, 0, 48, 1024)
      for (let j = 0; j < 8; j++) {
        c.fillStyle = j % 2 ? '#fce6bf' : '#ecd3aa'
        c.beginPath()
        c.roundRect(0, j * 128 + 2, 45, 125, 5)
        c.fill()
      }
      c.restore()
    }
    for (let i = 0; i < 80000; i++) {
      c.fillStyle = random() < 0.5 ? '#8d56260c' : '#ffffff33'
      c.fillRect(random() * 1024, random() * 1024, random() * 5, random() * 4)
    }
  })
  map.repeat.y = 1 / 5.5
  return map
}

export function lawn(width: number) {
  const map = texture(512, (c) => {
    const random = dice(43)
    c.fillStyle = '#9bce59'
    c.fillRect(0, 0, 512, 512)
    for (let i = 0; i < 2600; i++) {
      c.fillStyle = random() > 0.5 ? '#f9fc8733' : '#4d9d572c'
      c.beginPath()
      c.ellipse(random() * 512, random() * 512, 2 + random() * 6, 2 + random() * 4, 0, 0, 7)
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
    c.fillStyle = '#ffe9bf'
    c.fillRect(0, 0, 256, 256)
    c.fillStyle = '#d9b091'
    c.fillRect(0, 234, 256, 22)
    c.fillRect(53, 48, 150, 145)
    c.fillStyle = '#fff8dc'
    c.fillRect(56, 44, 144, 144)
    c.fillRect(42, 174, 172, 16)
    c.fillStyle = '#6396ad'
    for (const x of [65, 132]) for (const y of [53, 114]) c.fillRect(x, y, 59, 53)
  })
  map.repeat.set(1 / 3.4, 1 / 3.3)
  return map
}

export function sky(scene: T.Scene) {
  const grad = texture(512, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 512)
    g.addColorStop(0, '#3899e6')
    g.addColorStop(0.33, '#55b8f6')
    g.addColorStop(0.435, '#8bd7ff')
    g.addColorStop(0.51, '#ffeeca')
    g.addColorStop(1, '#fcefd5')
    c.fillStyle = g
    c.fillRect(0, 0, 512, 512)
  })
  const dome = new T.Mesh(
    new T.SphereGeometry(410, 48, 36),
    new T.MeshBasicMaterial({ map: grad, side: T.BackSide, fog: false }),
  )
  const group = new T.Group()
  scene.add(dome, group)
  const random = dice(144)
  const cloud = new T.SphereGeometry(1, 14, 10)
  const mat = new T.MeshLambertMaterial({
    color: 0xfffdf4,
    emissive: 0xc9e2ff,
    emissiveIntensity: 0.55,
    fog: false,
  })
  const balls = new T.InstancedMesh(cloud, mat, 140)
  group.add(balls)
  for (let i = 0; i < 20; i++) {
    const angle = (i * Math.PI) / 10
    const h = 13 + random() * 48
    for (let j = -3; j <= 3; j++) {
      const s = 4 + random() * 9
      const ball = new T.Object3D()
      ball.position.set(
        Math.sin(angle) * 225 + j * 6 * Math.cos(angle),
        h + (3 - Math.abs(j)) * 2,
        Math.cos(angle) * 225 - j * 6 * Math.sin(angle),
      )
      ball.scale.set(1.6 * s, s * (1 - 0.2 * Math.abs(j)), s * 1.4)
      ball.updateMatrix()
      balls.setMatrixAt(i * 7 + j + 3, ball.matrix)
    }
  }
  // Two soft silhouettes beyond the loaded neighbourhood.
  const hills = new T.Group()
  scene.add(hills)
  for (let layer = 0; layer < 2; layer++) {
    const points = [],
      tints = [],
      indices = []
    const radius = layer ? 155 : 171
    const tint = new T.Color(layer ? '#96ceb7' : '#a2d2db')
    for (let i = 0; i <= 512; i++) {
      const a = (i * Math.PI) / 256
      const height = layer
        ? 10 + 4 * Math.cos(a * 11) + 3 * Math.sin(a * 6)
        : 18 + 7 * Math.sin(a * 8) + 6 * Math.cos(a * 4)
      for (const y of [-8, height + random() * 0.74]) {
        points.push(radius * Math.sin(a), y, radius * Math.cos(a))
        tints.push(...(y < 0 ? new T.Color('#fff2db') : tint).toArray())
      }
      const j = i * 2
      if (i < 512) indices.push(j, j + 1, j + 2, j + 2, j + 1, j + 3)
    }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(points, 3))
    geo.setAttribute('color', new T.Float32BufferAttribute(tints, 3))
    geo.setIndex(indices)
    hills.add(
      new T.Mesh(geo, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, fog: false })),
    )
  }
  return (p: T.Vector3, time: number) => {
    hills.position.copy(p)
    dome.position.copy(p)
    group.position.copy(p)
    group.rotation.y = 0.07 + time * 0.001
  }
}
