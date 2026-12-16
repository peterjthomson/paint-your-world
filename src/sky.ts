import { alpine } from './alpine'
import * as T from 'three'
import { createElement, Sun, Sunset, MoonStar } from 'lucide'
import { dice } from './art'
import { get, tell } from './controls'
import { read, save } from './storage'

// A tiling field of billows. Generate it once, then sample at different
// scales for the cloud layers and the ripples reflected in the harbour.
function turbulence() {
  const random = dice(8434),
    size = 512
  const pixels = new Float32Array(size * size)
  for (let n = 8, gain = 0.49; n <= size; n *= 2, gain *= 0.53) {
    const field = Float32Array.from({ length: n * n }, random)
    const sample = (x: number, y: number) => field[(x % n) + (y % n) * n]
    const fade = (t: number) => t * t * (3 - 2 * t)
    const mix = T.MathUtils.lerp
    for (let i = 0; i < size * size; i++) {
      const u = ((i % size) * n) / size,
        v = (Math.floor(i / size) * n) / size
      const x = Math.floor(u),
        y = Math.floor(v),
        t = fade(u - x)
      pixels[i] +=
        gain *
        mix(
          mix(sample(x, y), sample(x + 1, y), t),
          mix(sample(x, y + 1), sample(x + 1, y + 1), t),
          fade(v - y),
        )
    }
  }
  const map = new T.DataTexture(
    Uint8Array.from(pixels, (v) => Math.min(v * 255, 255)),
    size,
    size,
    T.RedFormat,
  )
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.needsUpdate = true
  return map
}

const looks = [
  {
    name: 'Daylight',
    icon: Sun,
    direction: [30, 32, -13],
    light: 0xffe4ac,
    power: 3.31,
    ambient: 0xaed8fa,
    bounce: 0xe5bfa0,
    fill: 1.6,
    glow: 0,
    zenith: 0x137cc5,
    haze: 0xf8e6cd,
    cloud: 0xfffdf2,
    shade: 0x94aecf,
    sea: 0x007e96,
  },
  {
    name: 'Golden hour',
    icon: Sunset,
    direction: [-34, 5, 15],
    light: 0xffba70,
    power: 3.3,
    ambient: 0xc9c6fc,
    bounce: 0xffb496,
    fill: 1.48,
    glow: 0.67,
    zenith: 0x4c6eb4,
    haze: 0xffc9aa,
    cloud: 0xffe3b6,
    shade: 0xad7795,
    sea: 0x296793,
  },
  {
    name: 'Blue hour',
    icon: MoonStar,
    direction: [-14, 10, -32],
    light: 0xb5c9ff,
    power: 1.38,
    ambient: 0x9596ec,
    bounce: 0xe392b2,
    fill: 1.03,
    glow: 1,
    zenith: 0x293169,
    haze: 0xe39bb9,
    cloud: 0xe6bbdc,
    shade: 0x655997,
    sea: 0x214773,
  },
]
const uniforms = {
  field: { value: turbulence() },
  skyTime: { value: 0 },
  solar: { value: new T.Vector3() },
  zenith: { value: new T.Color() },
  haze: { value: new T.Color() },
  cloud: { value: new T.Color() },
  shade: { value: new T.Color() },
  sea: { value: new T.Color() },
  sunshine: { value: new T.Color() },
  moon: { value: 0 },
}

const skyFunctions = `
uniform sampler2D field;
uniform float skyTime, moon;
uniform vec3 solar, zenith, haze, cloud, shade, sea, sunshine;

vec3 atmosphere(vec3 ray) {
  float above = max(0.,ray.y);
  float alignment = max(dot(solar,ray),0.);
  vec3 sky = mix(haze,zenith,1.-exp(-above*5.7));
  sky += sunshine * (0.26*pow(alignment,5.)+0.22*pow(alignment,40.));
  return sky;
}

// Sky and reflection share the same drifting cloud bank. Offset the
// second sample towards the sun to reveal brightly lit edges.
vec3 clouds(vec3 ray, vec3 sky) {
  vec2 wind = skyTime * vec2(0.00074,0.00015);
  vec2 uv = (cameraPosition.xz * 0.000075 + ray.xz*0.137/(max(0.,ray.y)+0.19)) + wind;
  float mass = texture2D(field,uv).r;
  float details = texture2D(field,uv*3.7-wind*0.6).r;
  float billow = mass*0.73+details*0.27;
  float curl = texture2D(field,uv*9.4 + details*.11).r - .5;
  billow += curl * .068;
  float cover = smoothstep(0.48,0.54,billow)*smoothstep(0.015,0.12,ray.y);
  float shadow = texture2D(field,uv + solar.xz*0.032).r;
  float light = clamp(0.88 + (mass-shadow)*2.1 - (billow-0.5)*2.9 + curl*.37,0.,1.);
  vec3 colour = mix(shade,cloud,light) + .12*sunshine*(1.-smoothstep(.50,.545,billow));
  colour += 0.27*sunshine*pow(max(dot(ray,solar),0.),4.);
  return mix(sky,colour,cover);
}
`

export function sky(scene: T.Scene, sun: T.DirectionalLight, ambient: T.HemisphereLight, mist: T.FogExp2) {
  const dome = new T.Mesh(
    new T.SphereGeometry(6900, 48, 36),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms,
      vertexShader: `
      varying vec3 direction;
      void main() {
        direction=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
      fragmentShader:
        skyFunctions +
        `
      varying vec3 direction;
      void main() {
        vec3 ray=normalize(direction);
        vec3 sky=clouds(ray,atmosphere(ray));
        float angle=distance(ray,solar);
        float disc=1.-smoothstep(0.031,0.034,angle);
        float glow=exp(-angle*12.)*0.84 + exp(-angle*4.)*0.26;
        sky += sunshine*glow*(1.-moon*0.73);
        sky = mix(sky,vec3(1.,1.,0.91),disc);
        vec2 stars = floor(ray.xz/(ray.y+1.15)*510.);
        float star = fract(sin(dot(stars,vec2(13.3,97.5)))*26871.32);
        sky += step(.998,star)*moon*smoothstep(.15,.5,ray.y)*0.55;
        gl_FragColor=vec4(sky,1.);
        #include <colorspace_fragment>
      }
    `,
    }),
  )
  dome.renderOrder = 10
  scene.add(dome)
  // A broad, soft return from the sunlit side of the street.
  const bounce = new T.DirectionalLight(0xffebcf)
  bounce.position.set(-2, 2.5, 4.5)
  scene.add(bounce)
  const light = get('light')
  const saved = read('light', 'Daylight')
  let index = Math.max(
    0,
    looks.findIndex((look) => look.name === saved),
  )
  function change() {
    const look = looks[index]
    sun.color.set(look.light)
    sun.intensity = look.power
    bounce.intensity = 0.23 * look.fill * (index === 2 ? 0.33 : 1)
    ambient.color.set(look.ambient)
    ambient.groundColor.set(look.bounce)
    ambient.intensity = look.fill
    mist.color.set(look.haze)
    for (const key of ['zenith', 'haze', 'cloud', 'shade', 'sea'] as const) uniforms[key].value.set(look[key])
    uniforms.solar.value.fromArray(look.direction).normalize()
    uniforms.sunshine.value.set(look.light)
    uniforms.moon.value = index === 2 ? 1 : 0
    light.replaceChildren(createElement(look.icon))
    light.title = look.name + ' · Change light (L)'
  }
  change()
  light.onclick = () => {
    index = (index + 1) % looks.length
    change()
    save('light', looks[index].name)
    tell(looks[index].name, 1250)
  }
  return (position: T.Vector3, time: number, extent: number) => {
    uniforms.skyTime.value = time
    dome.position.copy(position)
    sun.position.copy(sun.target.position).addScaledVector(uniforms.solar.value, extent * 2.2)
    return looks[index].glow
  }
}

// Both the close, paintable water polygons and blue pixels in the
// distant land-cover texture use world coordinates so ripples join.
export function withWater(material: T.MeshLambertMaterial) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader =
      'varying vec3 surfacePoint;\n' +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `#include <project_vertex>
      surfacePoint = (modelMatrix*vec4(transformed,1.)).xyz;`,
      )
    shader.fragmentShader =
      'varying vec3 surfacePoint;\n' +
      skyFunctions +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      float ocean = smoothstep(0.18,0.4,diffuseColor.b-diffuseColor.r);
      if(ocean>0.) {
        vec3 sight = surfacePoint-cameraPosition;
        float dist = length(sight);
        vec3 ray = sight / max(0.001,dist);
        vec2 p = surfacePoint.xz;
        // Break up repetition in the fine waves on long sight lines.
        p += 31. * vec2(texture2D(field,p*.00024).r,texture2D(field,p*.00031).r);
        vec2 drift = vec2(0.02,0.035)*skyTime;
        vec2 ripples = vec2(texture2D(field,p*vec2(0.043,0.124)+drift).r,
                            texture2D(field,p*vec2(0.12,0.055)-drift).r)-0.5;
        vec2 chop = vec2(texture2D(field,p*vec2(.002,.009)+drift*.1).r,
                         texture2D(field,p*vec2(.006,.002)-drift*.1).r)-0.5;
        vec2 swell = vec2(texture2D(field,p*.0007+drift*.01).r,
                          texture2D(field,p*.0016-drift*.02).r)-0.5;
        ripples *= 1.-0.95*smoothstep(40.,340.,dist);
        chop *= 1.-0.75*smoothstep(180.,1800.,dist);
        vec2 tilt = ripples*0.64 + chop*0.39 + swell*.24;
        vec3 normalSea=normalize(vec3(tilt.x,1.,tilt.y));
        vec3 reflected=reflect(ray,normalSea);
        vec3 sky = clouds(reflected,atmosphere(reflected));
        float sheen = pow(1.-min(1.,abs(ray.y)),3.);
        float spec=max(0.,dot(reflected,solar));
        float current = smoothstep(-.1,.15,chop.y + swell.x);
        vec3 deep = mix(sea * .62, sea * vec3(.98,1.65,1.21),current);
        deep *= .92 + .73 * ripples.x + .25 * swell.y;
        vec3 water = mix(deep,sky,0.19+0.39*sheen);
        water += sunshine*(pow(spec,150.)*0.46 + pow(spec,980.)*1.65);
        float sparkle= smoothstep(.17,.21,tilt.x+tilt.y);
        water += vec3(0.46,0.65,0.73)*sparkle;
        outgoingLight = mix(outgoingLight,water,ocean);
      } else {
        vec2 land = surfacePoint.xz;
        float wash = texture2D(field,land*.0021).r - .5;
        float grain = texture2D(field,land*vec2(.012,.027)).r - .5;
        outgoingLight *= 1. + wash * vec3(.83,.56,.19) + grain * .52;
        ${alpine('surfacePoint', 'grain + wash')}
      }
      #include <opaque_fragment>`,
      )
  }
  return material
}
