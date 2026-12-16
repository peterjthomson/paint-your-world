import * as T from 'three'
import { dice } from './art'
import { settings } from './controls'

const tau = Math.PI * 2
const sand = (x: number, z: number) =>
  -18.4 +
  0.66 * Math.sin(0.35 * x + 0.18 * z) +
  0.37 * Math.sin(0.45 * z - 0.11 * x) +
  0.16 * Math.sin(x * 0.95)
const material = new T.MeshLambertMaterial({ vertexColors: false })
const rounded = new T.SphereGeometry(1, 10, 7)
const stem = new T.CylinderGeometry(0.68, 1, 1, 7)
const pose = new T.Object3D()

// Instanced shapes keep the amount of underwater detail independent of
// the number of draw calls. Use real fins and forked moving tails.
class School {
  mesh: T.InstancedMesh
  count = 0
  constructor(
    parent: T.Object3D,
    capacity: number,
    geo: T.BufferGeometry = rounded,
    mat: T.Material = material,
  ) {
    this.mesh = new T.InstancedMesh(geo, mat, capacity)
    this.mesh.frustumCulled = false
    parent.add(this.mesh)
  }
  add(
    colour: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    roll = 0,
    yaw = 0,
    parent?: T.Matrix4,
  ) {
    pose.position.set(x, y, z)
    pose.rotation.set(0, yaw, roll, 'YXZ')
    pose.scale.set(w, h, d)
    pose.updateMatrix()
    if (parent) pose.matrix.premultiply(parent)
    this.mesh.setColorAt(this.count, new T.Color(colour))
    this.mesh.setMatrixAt(this.count++, pose.matrix)
  }
  finish() {
    this.mesh.count = this.count
    this.mesh.instanceMatrix.needsUpdate = true
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true
    this.count = 0
  }
}
const ripples = `
  uniform float t;
  varying vec3 p;
  float pools(vec2 q) {
    q+=.19*vec2(sin(q.y*2.+t*.66),cos(q.x*2.2-t*.62));
    float pattern=sin(q.x*2.7+t*.37)+sin(q.y*2.6-t*.68)+cos((q.x+q.y)*2.+t*.44);
    return pow(1.-min(1.,abs(pattern)*.55),7.);
  }
`
function oceanSurface(top: boolean, time: { value: number }) {
  const geo = new T.PlaneGeometry(156, 156, top ? 1 : 122, top ? 1 : 122).rotateX(-Math.PI / 2)
  return new T.Mesh(
    geo,
    new T.ShaderMaterial({
      uniforms: { t: time },
      side: T.DoubleSide,
      vertexShader: `
      varying vec3 p;
      void main(){
        p=(modelMatrix*vec4(position,1.)).xyz;
        ${top ? '' : 'p.y+=.66*sin(.35*p.x+.18*p.z)+.37*sin(.45*p.z-.11*p.x)+.16*sin(p.x*.95);'}
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
      fragmentShader:
        ripples +
        `
      void main(){
        vec2 q=p.xz;
        float d=length(cameraPosition-p);
        float light=pools(q*.54)+.55*pools(q*.92+9.8);
        float wave=sin(q.x*.75+q.y*1.3+.45*sin(.65*q.x+t*.76));
        vec3 blue=vec3(.0097,.202,.29);
        ${
          top
            ? `
          vec3 c=mix(vec3(.034,.51,.62),vec3(.37,.96,.89),.52+.27*wave+.25*light);
          c+=.28*light+vec3(.22,.31,.26)*pow(max(0.,(p.y-cameraPosition.y)/d),2.);
        `
            : `
          float lines=.041*cos(9.*q.y+1.8*sin(2.9*q.x+q.y)+.86*sin(q.x*5.));
          vec3 c=mix(vec3(.148,.398,.343),vec3(.79,.71,.359),.61+.21*wave+.15*sin(q.x*1.43));
          c+=vec3(.27,.505,.398)*light+lines;
          c*=.9+.13*sin(q.y*.32+q.x*.48+t*.34);
        `
        }
        gl_FragColor=vec4(mix(c,blue,smoothstep(4.,43.,d)),1.);
        #include <colorspace_fragment>
      }`,
    }),
  )
}

const palettes = [
  ['#ff743a', '#fff7cf', '#973c2a'],
  ['#2f8ddd', '#ffd437', '#163053'],
  ['#ffd534', '#fff5d7', '#28374f'],
  ['#16c9a6', '#fe9572', '#096588'],
]
const wrap = (v: number, span: number) => T.MathUtils.euclideanModulo(v + span / 2, span) - span / 2
function shoals(scene: T.Scene) {
  const fish = new School(scene, 2500)
  const body = new T.Object3D()
  const random = dice(409)
  const schools = Array.from({ length: 24 }, (_, i) => ({
    x: random() * 56,
    z: random() * 56,
    y: 3 + random() * 12.3,
    angle: random() * tau,
    speed: 1 + random() * 1.3,
    scale: 0.61 + random() * 0.67,
    colour: palettes[i % 4],
    members: Array.from({ length: 7 }, () => [
      random() * 4 - 2,
      random() * 2 - 1,
      random() * 3 - 1.5,
      random() * 0.42 + 0.71,
    ]),
  }))
  return (time: number, p: T.Vector3, depth: number) => {
    for (const [i, school] of schools.entries()) {
      const {
        angle,
        speed,
        y,
        colour: [main, fin, accent],
      } = school
      const phase = time * 0.38 + i
      let x = p.x + wrap(school.x + time * speed * Math.cos(angle) - p.x, 56)
      let z = p.z + wrap(school.z - time * speed * Math.sin(angle) - p.z, 56)
      let turn = angle + 0.22 * Math.cos(phase),
        level = y
      // Two curious shoals circle the boat. Other schools have their own
      // routes, so swimming forward crosses through the passing fish.
      if (i < 2) {
        const a = time * 0.41 + i * Math.PI + 0.46
        x = p.x + 6.8 * Math.cos(a)
        z = p.z + 6.8 * Math.sin(a)
        turn = -a - Math.PI / 2
        level = Math.max(2.8, depth - (i ? 2.8 : 0.1))
      }
      for (const [j, [dx, dy, dz, size]] of school.members.entries()) {
        const a = time * 6 + i + j * 1.74
        const px = x + dx + 0.41 * Math.sin(phase + j),
          pz = z + dz + 0.51 * Math.cos(phase + j)
        const py = -level + 0.49 * Math.cos(phase) + dy + 0.17 * Math.sin(a * 0.71)
        const flee = Math.max(0, 3.3 - Math.hypot(px - p.x, py + depth, pz - p.z))
        body.position.set(px, py + flee * 0.46, pz)
        body.scale.setScalar(size * school.scale)
        body.rotation.set(
          0,
          turn + 0.12 * Math.sin(a) + flee * 0.44,
          0.08 * Math.sin(a * 0.6) + flee * 0.126,
          'YXZ',
        )
        body.updateMatrix()
        const add = (
          c: string,
          x: number,
          y: number,
          z: number,
          w: number,
          h: number,
          d: number,
          roll = 0,
          yaw = 0,
        ) => fish.add(c, x, y, z, w, h, d, roll, yaw, body.matrix)
        add(main, 0, 0, 0, 0.462, 0.232, 0.125)
        add(fin, -0.072, 0.18, 0, 0.19, 0.105, 0.023, 0.12)
        add(accent, -0.238, 0, 0, 0.063, 0.21, 0.119)
        add(fin, -0.188, 0, 0, 0.058, 0.221, 0.124)
        add(fin, 0.168, 0, 0, 0.046, 0.224, 0.124)
        const beat = 0.64 * Math.sin(a * 1.55)
        for (const s of [-1, 1]) {
          add(fin, -0.487, s * 0.076, 0.12 * beat, 0.16, 0.064, 0.029, -s * 0.63, beat)
          add(cream, 0.31, 0.052, s * 0.083, 0.058, 0.058, 0.033)
          add('#142435', 0.326, 0.058, s * 0.106, 0.036, 0.038, 0.021)
          add(main, 0.012, -0.069, s * 0.118, 0.135, 0.051, 0.031, 0.42, s * 0.43)
        }
      }
    }
    fish.finish()
  }
}
const cream = '#fff8d2'

function garden(scene: T.Scene) {
  const pieces = new School(scene, 3400),
    branches = new School(scene, 5100, stem)
  let lastX = Infinity,
    lastZ = Infinity
  return (p: T.Vector3) => {
    const cx = Math.round(p.x / 9),
      cz = Math.round(p.z / 9)
    if (lastX === cx && lastZ === cz) return
    lastX = cx
    lastZ = cz
    for (let ix = cx - 4; ix <= cx + 4; ix++)
      for (let iz = cz - 4; iz <= cz + 4; iz++) {
        const r = dice((ix * 1933477) ^ (iz * 79643173) ^ 7165)
        const x = ix * 9 + 6 * r() - 3,
          z = iz * 9 + 6 * r() - 3
        const y = sand(x, z)
        const base = 0.67 + r() * 1.33
        pieces.add('#568986', x, y - 0.15, z, base * 1.59, base * 0.66, base * 1.47, r() * 0.32)
        pieces.add(
          '#49837e',
          x + base * 0.61,
          y + 0.16,
          z + 0.36,
          base * 0.74,
          base * 0.77,
          base * 0.812,
          -0.192,
        )
        const colour = ['#fe6961', '#ffb13c', '#d65ca6', '#d45e7b'][(r() * 4) | 0]
        for (let n = 0; n < 3; n++) {
          const a = r() * tau
          const u = x + Math.sin(a) * base,
            v = z + Math.cos(a) * base
          const h = y + base * 0.3
          for (let j = -2; j <= 2; j++) {
            const length = 0.62 + r() * 0.84,
              tilt = j * 0.361
            const w = u - Math.sin(tilt) * length,
              b = h + Math.cos(tilt) * length
            branches.add(colour, (u + w) / 2, (h + b) / 2, v, 0.107, length, 0.105, tilt)
            branches.add(colour, w, b + 0.195, v, 0.098, 0.51, 0.099)
            pieces.add(j % 2 ? cream : colour, w, b + 0.44, v, 0.082, 0.095, 0.082)
          }
          for (let k = 0; k < 3; k++) {
            const size = r() * 0.4 + 0.21
            pieces.add(
              k === 1 ? '#f39347' : '#cf63a7',
              u - 0.32,
              y + 0.54 + k * 0.17,
              v + 0.36,
              size,
              0.129,
              size,
              0.22,
            )
          }
        }
        for (let n = 0; n < 8; n++) {
          const u = x + base + 0.55 + r(),
            v = z + r() * 1.62 - 0.8
          pieces.add(
            n % 2 ? '#22896b' : '#5abc70',
            u,
            y + 0.55,
            v,
            0.14,
            0.7 + 1.13 * r(),
            0.082,
            0.9 * r() - 0.45,
            r() * tau,
          )
        }
        // Dark painted contact under each outcrop.
        pieces.add('#3d8884', x, y - 0.47, z, 2.17 * base, 0.55, 1.68 * base)
      }
    pieces.finish()
    branches.finish()
  }
}

export class Reef {
  private scene = new T.Scene()
  private time = { value: 0 }
  private floor = oceanSurface(false, this.time)
  private surface = oceanSurface(true, this.time)
  private fish = shoals(this.scene)
  private coral = garden(this.scene)
  private bubbles = new School(
    this.scene,
    96,
    new T.SphereGeometry(1, 9, 6),
    new T.MeshPhongMaterial({
      blending: T.AdditiveBlending,
      transparent: true,
      opacity: 0.43,
      depthWrite: false,
      shininess: 95,
      specular: 0xffffff,
    }),
  )
  private motes = new T.Points(
    new T.BufferGeometry(),
    new T.PointsMaterial({ color: '#deffff', size: 0.042, transparent: true, opacity: 0.63 }),
  )
  private sun = new T.DirectionalLight(0xfff8c5, 2.37)
  private lamp = new T.PointLight(0xbaffec, 15, 9)
  private lens = new T.PerspectiveCamera()
  private rays = new T.Mesh(
    new T.PlaneGeometry(108, 19),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: { t: this.time },
      vertexShader: `varying vec2 v;void main(){
      v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
      fragmentShader: `uniform float t;varying vec2 v;
    void main(){
      float x=(v.x+.092*v.y)*54.;
      float bands=sin(x+t*.21)+.36*sin(x*2.7-t*.29)+.26*sin(7.*x+t*.5);
      float glow=pow(smoothstep(-.8,1.7,bands),2.)*v.y*.21;
      gl_FragColor=vec4(.29,.78,.73,glow);
    }`,
    }),
  )
  constructor() {
    const r = dice(704)
    this.scene.fog = new T.FogExp2(0x197c93, 0.031)
    this.scene.background = new T.Color(0x197c93)
    this.sun.position.set(-7, 14, 6)
    this.motes.geometry.setAttribute(
      'position',
      new T.Float32BufferAttribute(
        Array.from({ length: 3600 }, () => r() * 46 - 23),
        3,
      ),
    )
    this.scene.add(
      this.rays,
      this.floor,
      this.surface,
      this.sun,
      this.lamp,
      new T.HemisphereLight(0xa8f8ff, 0x70ab95, 1.98),
      this.motes,
    )
  }
  render(
    renderer: T.WebGLRenderer,
    player: T.Group,
    camera: T.PerspectiveCamera,
    time: number,
    depth: number,
    paint: boolean,
  ) {
    const parent = player.parent!,
      p = player.position,
      worldY = p.y
    const focus = p.clone()
    focus.y = -depth + 1.16
    this.lens.copy(camera)
    this.lens.position.y = T.MathUtils.clamp(camera.position.y - worldY - depth, -15.65, -0.36)
    this.lens.lookAt(focus)
    const front = focus.clone().sub(this.lens.position).setY(0).normalize()
    this.rays.position.copy(focus).addScaledVector(front, 13).setY(-9.5)
    this.rays.rotation.y = Math.atan2(-front.x, -front.z)
    const x = Math.round(p.x / 6) * 6,
      z = Math.round(p.z / 6) * 6
    this.time.value = time
    this.surface.position.set(x, 0, z)
    this.floor.position.set(x, -18.4, z)
    this.coral(p)
    this.fish(time, p, depth)
    this.motes.position.set(x, -10 + Math.sin(time * 0.36), z)
    const jet = new T.Vector3(0, 0.71, -2.08).applyQuaternion(player.quaternion)
    for (let i = 0; paint && i < 68; i++) {
      const t = (time * 0.716 + i * 0.234562) % 1,
        a = i * 16.67
      const s = (0.026 + (i % 6) * 0.013) * (1 - t ** 3)
      const side = (i % 2 ? 1 : -1) * (0.58 + 0.71 * t)
      this.bubbles.add(
        i % 3 ? settings.color : '#c6ffff',
        p.x + jet.x * (0.91 + t * 0.78) + side * jet.z * 0.57 + Math.sin(a + t) * t * 0.81,
        -depth + jet.y + t * t * 2.12 + 0.28 * t * Math.cos(a),
        p.z + jet.z * (0.91 + t * 0.78) - side * jet.x * 0.57 + Math.cos(a + t) * t * 0.82,
        s,
        s,
        s,
      )
    }
    this.bubbles.finish()
    this.lamp.position.copy(focus).addScaledVector(jet, -1.6)
    // Share the real player and geographic X/Z coordinates. The chart
    // contains no bathymetry, so render depth relative to a local surface.
    this.scene.add(player)
    p.y = -depth
    try {
      renderer.render(this.scene, this.lens)
    } finally {
      p.y = worldY
      parent.add(player)
    }
  }
}
