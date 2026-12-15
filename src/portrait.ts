import * as T from 'three'
import { dice, texture } from './art'

// A painted woodland behind the dressing mirror. Blur successive layers by
// distance so fine branches never compete with the eyes and fur.
function clearing() {
  const rand = dice(1441)
  const map = texture(1280, (c) => {
    const grad = c.createLinearGradient(0, 0, 0, 1280)
    for (const [t, color] of [
      [0, '#567d71'],
      [0.41, '#28546a'],
      [0.7, '#123341'],
      [0.8, '#365339'],
      [0.99, '#182d2c'],
    ] as const)
      grad.addColorStop(t, color)
    c.fillStyle = grad
    c.fillRect(0, 0, 1280, 1280)
    function spot(x: number, y: number, r: number, col: string) {
      c.fillStyle = col
      c.beginPath()
      c.arc(x, y, r, 0, 7)
      c.fill()
    }
    const glow = (x: number, y: number, r: number, col: string) => {
      const g = c.createRadialGradient(x, y, 0, x, y, r)
      g.addColorStop(0, col)
      g.addColorStop(1, '#ffffff00')
      c.fillStyle = g
      c.fillRect(x - r, y - r, 2 * r, 2 * r)
    }
    for (let layer = 0; layer < 3; layer++) {
      const dark = ['#254855', '#193443', '#142832'][layer],
        light = ['#738865', '#4f714b', '#466235'][layer]
      for (let i = 0; i < 13; i++) {
        const x = rand() * 1550 - 130
        if (layer === 2 && Math.abs(x - 640) < 340) continue
        const bend = (rand() - 0.5) * 270,
          w = 22 + rand() * 49 * (1 + layer)
        c.lineCap = 'round'
        c.strokeStyle = dark
        c.lineWidth = w
        c.beginPath()
        c.moveTo(x, 1110)
        c.bezierCurveTo(x + bend, 750, x - bend * 0.7, 447, x - bend * 1.71, -100)
        c.stroke()
        for (const sign of [-1, 1]) {
          c.lineWidth = w * 0.29
          c.beginPath()
          c.moveTo(x, 612)
          c.quadraticCurveTo(x + sign * 131, 493, x + sign * 286, 108)
          c.stroke()
        }
      }
      for (let i = 0; i < 95; i++) {
        const x = rand() * 1280,
          y = rand() < 0.5 ? rand() * 360 : 815 + rand() * 289
        const tint = rand() > 0.4 ? light : dark
        for (let j = 0; j < 54; j++) {
          const offset = (rand() - 0.5) * 140
          spot(x + offset, y + rand() * 135, 11 + rand() * 39, rand() < 0.17 ? '#9aab42' : tint)
        }
      }
      c.save()
      c.filter = 'blur(' + (13 - layer * 4) + 'px)'
      c.drawImage(c.canvas, -8, -8, 1296, 1296)
      c.restore()
    }
    glow(799, 128, 781, '#fff2b6cc')
    glow(537, 605, 418, '#5c93ba8a')
    glow(622, 1100, 295, '#c9d68666')
    for (let j = 0; j < 1200; j++) {
      const y = 1114 + rand() * 240
      c.fillStyle = rand() < 0.5 ? '#c1b56b59' : '#66754d80'
      c.beginPath()
      c.ellipse(1280 * rand(), y, 10 + rand() * 53, rand() * 8, 0, 0, 7)
      c.fill()
    }
    for (let i = 0; i < 315; i++) {
      const x = rand() * 1280,
        y = rand() ** 1.7 * 1170
      const r = rand() ** 2 * 24 + 1
      c.globalAlpha = 0.09 + 0.31 * rand()
      spot(x, y, r, rand() > 0.72 ? '#b3eaff' : '#fff7a2')
      if (r < 7) {
        c.globalAlpha = 0.87
        glow(x, y, r * 5, '#ffe68899')
        spot(x, y, r * 0.68, '#fffad7')
      }
    }
    c.globalAlpha = 1
    const edge = c.createRadialGradient(652, 484, 215, 652, 484, 815)
    edge.addColorStop(0, '#05182700')
    edge.addColorStop(1, '#041429d9')
    c.fillStyle = edge
    c.fillRect(0, 0, 1280, 1280)
    c.save()
    c.filter = 'blur(2.6px)'
    c.drawImage(c.canvas, -2, -2, 1284, 1284)
    c.restore()
  })
  map.wrapS = map.wrapT = T.ClampToEdgeWrapping
  return map
}

export class Portrait {
  private scene = new T.Scene()
  private camera = new T.OrthographicCamera(-2, 2, 2, -2, 0.1, 40)
  private backdrop = clearing()
  constructor() {
    this.scene.background = this.backdrop
    const key = new T.DirectionalLight(0xffdfbc, 2.21)
    key.position.set(-3, 4.1, 4.65)
    key.castShadow = true
    Object.assign(key.shadow.camera, { left: -2, right: 2, top: 3, bottom: -2, near: 0.2, far: 15 })
    key.shadow.mapSize.set(1024, 1024)
    key.shadow.normalBias = 0.003
    key.shadow.bias = -0.00037
    const edge = new T.DirectionalLight(0xffd894, 5.96)
    edge.position.set(1.65, 2, -3.15)
    const bounce = new T.DirectionalLight(0x83ceff, 1.47)
    bounce.position.set(2, -0.25, 0.77)
    const shade = new T.Mesh(new T.PlaneGeometry(6, 6), new T.ShadowMaterial({ opacity: 0.12 }))
    shade.rotation.x = -Math.PI / 2
    shade.receiveShadow = true
    this.scene.add(key, bounce, edge, new T.HemisphereLight(0xc7dcff, 0xffd8d3, 0.92), shade)
  }
  render(renderer: T.WebGLRenderer, actor: T.Group, width: number, height: number, zoom: number) {
    if (actor.parent !== this.scene) this.scene.add(actor)
    const cam = this.camera,
      aspect = width / height
    const range = T.MathUtils.lerp(Math.max(2.81, 2.53 / aspect), Math.max(1.786, 1.391 / aspect), zoom)
    const y = T.MathUtils.lerp(1.19, 1.574, zoom)
    Object.assign(cam, {
      left: (-range * aspect) / 2,
      right: (range * aspect) / 2,
      top: range / 2,
      bottom: -range / 2,
    })
    cam.position.set(0, y + 0.749, 10)
    cam.lookAt(0, y, actor.position.z)
    cam.setViewOffset(width, height, 0, 0, innerWidth, innerHeight)
    const fill = 1 - 0.27 * zoom
    this.backdrop.repeat.set((fill * innerWidth) / width, (fill * innerHeight) / height)
    this.backdrop.offset.set((1 - fill) * 0.5, 1 - (fill * innerHeight) / height)
    renderer.render(this.scene, cam)
  }
}
