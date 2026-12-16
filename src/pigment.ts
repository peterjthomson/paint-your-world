import { alpine } from './alpine'
import * as T from 'three'
import { dice, texture } from './art'

// A tile of overlapping brush marks. The red channel is value, green is
// colour temperature. Wrap each stroke, including the dry bristles at its tip.
const strokes = texture(512, (c) => {
  const rand = dice(4382)
  c.fillStyle = '#808080'
  c.fillRect(0, 0, 512, 512)
  for (let i = 0; i < 4300; i++) {
    const x = rand() * 512,
      y = rand() * 512
    const length = 8 + 25 * rand() ** 2,
      width = length * (0.14 + rand() * 0.23)
    const angle = 0.53 * Math.cos((x * Math.PI) / 128) + 0.6 * rand() - 0.48
    c.fillStyle = `rgba(${rand() > 0.5 ? 255 : 0}, ${rand() > 0.5 ? 255 : 0}, 128, ${0.16 + rand() * 0.36})`
    for (const u of [x, x < 256 ? x + 512 : x - 512])
      for (const v of [y, y < 256 ? y + 512 : y - 512]) {
        if (u < -40 || u > 552 || v < -40 || v > 552) continue
        c.save()
        c.translate(u, v)
        c.rotate(angle)
        c.beginPath()
        c.ellipse(0, 0, length, width, 0, 0, Math.PI * 2)
        c.fill()
        c.fillRect(-length * 0.71, -width * 0.55, length * 1.81, 0.95)
        c.fillRect(-length * 1.13, width * 0.43, length * 1.67, 0.74)
        c.restore()
      }
  }
})
strokes.colorSpace = T.NoColorSpace
strokes.anisotropy = 2

// Project soft contact shadows onto the actual sloping terrain and paving.
// One small mask per neighbourhood, updated only when the scenery streams in.
export class GroundShade {
  center = new T.Vector2()
  map = texture(1024, () => {})
  private ctx = this.map.image.getContext('2d')!
  constructor() {
    this.map.colorSpace = T.NoColorSpace
    this.map.flipY = false
    this.map.anisotropy = 1
  }
  reset(at: T.Vector2) {
    this.center.copy(at)
    const c = this.ctx
    c.resetTransform()
    c.fillStyle = 'white'
    c.fillRect(0, 0, 1024, 1024)
    c.translate(512, 512)
    c.scale(6.4, 6.4)
    c.translate(-at.x, -at.y)
    this.map.needsUpdate = true
  }
  under(p: T.Vector2, width: number, depth: number, angle = 0) {
    const c = this.ctx
    c.save()
    c.translate(p.x, p.y)
    c.rotate(-angle)
    c.scale(width, depth)
    const shade = c.createRadialGradient(0, 0, 0, 0, 0, 0.75)
    shade.addColorStop(0, '#000000ca')
    shade.addColorStop(0.44, '#00000080')
    shade.addColorStop(1, '#00000000')
    c.fillStyle = shade
    c.fillRect(-0.75, -0.75, 1.5, 1.5)
    c.restore()
  }
}

// Project across neighbouring meshes so the paint stays still when the
// camera moves. Mipmaps let small marks give way to broad washes in flight.
export function painted<M extends T.MeshLambertMaterial | T.MeshStandardMaterial>(
  material: M,
  ground?: GroundShade,
) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.strokes = { value: strokes }
    if (ground) {
      shader.uniforms.contact = { value: ground.map }
      shader.uniforms.originXZ = { value: ground.center }
    }
    shader.vertexShader =
      'varying vec3 paintPoint;\n' +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `#include <project_vertex>
      vec4 point = vec4(transformed,1.);
      #ifdef USE_INSTANCING
        point = instanceMatrix * point;
      #endif
      paintPoint = (modelMatrix * point).xyz;`,
      )
    shader.fragmentShader =
      `
      varying vec3 paintPoint;
      uniform sampler2D strokes;
      ${ground ? 'uniform sampler2D contact; uniform vec2 originXZ;' : ''}
      ` +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      vec2 uvPaint = vec2(paintPoint.x + paintPoint.z * .72,
                          paintPoint.z * .81 - paintPoint.x * .39 - paintPoint.y);
      vec2 fine = texture2D(strokes, uvPaint / 3.7).rg - 0.5;
      vec2 wash = texture2D(strokes, uvPaint.yx / 21. + fine * 0.009).rg - 0.5;
      vec2 distant = texture2D(strokes, uvPaint / 216.).rg - 0.5;
      float value = fine.r * .31 + wash.r * .36 + distant.r * .31;
      float warmth = fine.g * .21 + wash.g * .29 + distant.g * .28;
      outgoingLight *= vec3(1. + value) + warmth * vec3(.94,.26,-.68);
      ${
        ground
          ? `
        ${alpine('paintPoint', 'value')}
        vec2 delta = (paintPoint.xz - originXZ) / 160.;
        float fade = smoothstep(.38,.5,max(abs(delta.x),abs(delta.y)));
        float ao = mix(texture2D(contact,delta + .5).r, 1., fade);
        outgoingLight *= mix(vec3(.13,.23,.39), vec3(1.), ao);
      `
          : ''
      }
      #include <opaque_fragment>`,
      )
  }
  material.customProgramCacheKey = () => (ground ? 'paint-ground' : 'paint')
  return material
}

// Moving subjects need the grain attached to the model, including each
// animal in an instanced draw. A little warm bounce keeps faces legible
// under trees, with the same golden edge light as the portrait.
export function brushed<M extends T.MeshLambertMaterial | T.MeshStandardMaterial>(material: M) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.strokes = { value: strokes }
    shader.vertexShader =
      'varying vec2 grain;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
      grain = position.xy + position.z * vec2(.54, -.82);`,
      )
    shader.fragmentShader =
      'varying vec2 grain; uniform sampler2D strokes;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
        vec2 pigment = texture2D(strokes, grain * .51).rg - .5;
        float edge = pow(1. - max(0., dot(normal, normalize(vViewPosition))), 3.);
        outgoingLight += diffuseColor.rgb * (.09 + .07 * normal.y);
        outgoingLight *= 1. + pigment.r * .29 + pigment.g * vec3(.14, .04, -.15);
        outgoingLight += vec3(1.,.73,.4) * edge * (.17 + .19 * normal.y) * sqrt(diffuseColor.rgb);
        #include <opaque_fragment>`,
      )
  }
  return material
}
