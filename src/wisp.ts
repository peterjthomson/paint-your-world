import * as T from 'three'
import { dice, texture } from './art'
import { joint, surface } from './sculpt'

// A small will-o'-the-wisp for the robe's portrait pose. The base stays between
// the palms as the tip curls, and the light falls on the actual paws and chin.
const aura = texture(128, (c) => {
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
  g.addColorStop(0, '#dcffffdf')
  g.addColorStop(0.33, '#3bbdff75')
  g.addColorStop(1, '#1e68ff00')
  c.fillStyle = g
  c.fillRect(0, 0, 128, 128)
})
export function wisp(parent: T.Group) {
  const root = joint(parent, 0, 1.132, 0.525)
  const glow = new T.Sprite(
    new T.SpriteMaterial({ map: aura, blending: T.AdditiveBlending, depthWrite: false }),
  )
  glow.scale.setScalar(0.57)
  root.add(glow)
  const light = new T.PointLight(0x38ccff, 0.098, 0.74, 1.8)
  root.add(light)
  const material = new T.ShaderMaterial({
    uniforms: { clock: { value: 0 } },
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `
    uniform float clock;
    varying vec3 surfaceNormal;
    varying vec3 eye;
    varying vec2 coord;
    void main(){
      vec3 p=position;
      float t=uv.y;
      p.x+=t*t*(sin(t*11.0-clock*3.2)*.053-.097);
      p.z+=t*t*.044*sin(t*8.0-clock*2.65);
      p.xz*=1.0+sin(t*22.0+clock*3.4+uv.x*12.566)*.055;
      coord=uv;
      surfaceNormal=normalMatrix*normal;
      vec4 mv=modelViewMatrix*vec4(p,1.);
      eye=-mv.xyz;
      gl_Position=projectionMatrix*mv;
    }`,
    fragmentShader: `
    uniform float clock;
    varying vec3 surfaceNormal;
    varying vec3 eye;
    varying vec2 coord;
    void main(){
      float t=coord.y;
      float fresnel=pow(1.-abs(dot(normalize(surfaceNormal),normalize(eye))),1.8);
      float thread=pow(.5+.5*sin(coord.x*37.699+sin(11.*t+clock*2.)*3.0-clock*4.),7.);
      float core=1.-smoothstep(.04,.23,length((coord-vec2(.5,.253))*vec2(1.9,1.3)));
      vec3 light=mix(vec3(.025,.47,.98),vec3(.33,1.,1.),clamp(fresnel+thread*.57,0.,1.));
      light+=vec3(.79,.9,1.)*core;
      gl_FragColor=vec4(light,(.46+.51*fresnel+.35*core+.26*thread)*(1.-smoothstep(.46,1.018,t)));
    }`,
  })
  const drop = surface(40, 48, (u, v) => {
    const r =
      0.092 * Math.sqrt(1 - (1 - v) ** 18) * Math.exp(-((v - 0.221) ** 2) * 13) +
      0.013 * Math.sin(v * Math.PI)
    return [Math.sin((u - 0.5) * Math.PI * 2) * r, v * 0.358 - 0.098, Math.cos((u - 0.5) * Math.PI * 2) * r]
  })
  root.add(new T.Mesh(drop, material))
  const rand = dice(729)
  const motes = Array.from({ length: 34 }, () => ({
    a: rand() * Math.PI * 2,
    t: rand(),
    r: 0.065 + rand() * 0.103,
  }))
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.BufferAttribute(new Float32Array(motes.length * 3), 3))
  const sparks = new T.Points(
    geometry,
    new T.PointsMaterial({
      color: '#b6f8ff',
      size: 2.1,
      sizeAttenuation: false,
      transparent: true,
      opacity: 0.76,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  )
  sparks.frustumCulled = false
  root.add(sparks)
  return (t: number, amount: number) => {
    root.visible = amount > 0.35
    if (!root.visible) return
    root.scale.setScalar(T.MathUtils.smoothstep(amount, 0.35, 1))
    root.position.y = 1.132 + 0.011 * Math.sin(t * 3.43)
    light.intensity = (0.337 + 0.022 * Math.cos(t * 5.6)) * root.scale.x
    material.uniforms.clock.value = t
    const buffer = geometry.attributes.position
    motes.forEach(({ a, r, t: offset }, i) => {
      const age = (t * 0.63 + offset) % 1
      const radius = r * Math.sin(Math.PI * age)
      buffer.setXYZ(
        i,
        radius * Math.sin(a + t) - 0.084 * age * age,
        age * 0.319 - 0.082,
        radius * Math.cos(a + t),
      )
    })
    buffer.needsUpdate = true
  }
}
