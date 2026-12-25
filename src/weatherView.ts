import * as T from 'three'
import { dice } from './art'
import type { Weather } from './weather'

// The weather field lives across trips, as do these five GPU batches. All
// their geometry is static. Only centres, scales and uniforms need updating.
export function weatherView(scene: T.Scene, weather: Weather, shared: Record<string, T.IUniform>) {
  const random = dice(256)
  const group = new T.Group()
  scene.add(group)
  const uniforms = { ...shared, whirl: { value: 0 }, size: { value: 0 }, breeze: { value: 0 } }
  function material(vertexShader: string, fragmentShader: string) {
    return new T.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      vertexShader,
      fragmentShader,
    })
  }

  // Each cluster has a bright, irregular crown and a flatter underside.
  // Fade individual wisps near the eye as the scene fog takes over.
  const puffs = Array.from({ length: 14 }, (_, i) => {
    const a = i * 2.4
    const r = Math.sqrt(i / 14)
    return {
      x: r * Math.cos(a) * 0.81,
      y: (1 - r) * 0.22 + random() * 0.12 - 0.11,
      z: r * Math.sin(a) * 0.56,
      w: 0.68 - r * 0.34 + random() * 0.13,
    }
  })
  const billows = new T.InstancedMesh(
    new T.PlaneGeometry(2, 2),
    material(
      `
    varying vec2 point;
    varying float seed, fade;
    void main() {
      vec4 centre = viewMatrix * instanceMatrix[3];
      point = position.xy;
      seed = instanceMatrix[0].x;
      float dist = length(centre.xyz);
      fade = smoothstep(9.,seed*.6+14.,dist)*(1.-smoothstep(440.,645.,dist));
      centre.xy += point*vec2(seed,instanceMatrix[1].y);
      gl_Position = projectionMatrix*centre;
    }`,
      `
    uniform sampler2D field;
    uniform vec3 cloud, shade, sunshine;
    uniform float skyTime, cover, storm;
    varying vec2 point;
    varying float seed, fade;
    void main(){
      vec2 uv = point*.25+vec2(seed*.38, skyTime*.003);
      float noise = texture2D(field,uv).r-.5;
      float fine = texture2D(field,uv*4.+noise*.09).r-.5;
      float r = length(point)+noise*.39+fine*.19;
      float a = (1.-smoothstep(.57,1.,r))*fade*min(1.,cover*1.4);
      float sun = smoothstep(-.84,.65,point.y+point.x*.36-noise*.8+fine*.26);
      vec3 col = mix(shade,cloud,sun);
      col += (.12+fine*.38)*sunshine*smoothstep(.45,.92,r)*(1.-storm);
      gl_FragColor = vec4(col,a*.71);
      #include <colorspace_fragment>
    }`,
    ),
    weather.banks.length * puffs.length,
  )

  // Shafts fan out below the sunlit edge of each bank. Project the
  // horizontal offset towards the sun so they keep their direction on turns.
  const shafts = new T.InstancedMesh(
    new T.PlaneGeometry(2, 1),
    material(
      `
    uniform vec3 solar;
    varying vec2 v;
    varying float fade;
    void main(){
      v = uv;
      vec4 base = instanceMatrix[3];
      float lengthY = instanceMatrix[1].y*(1.-v.y);
      base.xyz -= vec3(solar.x*.64,1.,solar.z*.64)*lengthY;
      vec4 eye = viewMatrix*base;
      eye.x += position.x*instanceMatrix[0].x*(1.35-v.y*.74);
      fade = smoothstep(24.,95.,-eye.z)*(1.-smoothstep(395.,605.,-eye.z));
      gl_Position = projectionMatrix*eye;
    }`,
      `
    uniform float skyTime, cover, storm, moon;
    varying vec2 v;
    varying float fade;
    void main(){
      float u = v.x + .032*sin(skyTime*.52);
      float beam = exp(-pow(abs(u-.46)*6.,2.)) + .75*exp(-pow(abs(u-.74)*14.,2.))
         + .55*exp(-pow(abs(u-.23)*25.,2.));
      float a = beam*fade*smoothstep(.0,.65,v.y)*(1.-smoothstep(.83,1.,v.y));
      gl_FragColor = vec4(1.,.84,.5,a*cover*(1.-storm)*(1.-moon)*.67);
      #include <colorspace_fragment>
    }`,
    ),
    weather.banks.length,
  )
  shafts.material.blending = T.AdditiveBlending
  const transform = new T.Matrix4()
  const banks = weather.banks.slice()
  for (const mesh of [shafts, billows]) {
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.frustumCulled = false
  }

  // Wrap rain in a moving box around the lens. World-space streaks change
  // apparent direction with the aircraft instead of sticking to the screen.
  const drops = new T.BufferGeometry()
  const seeds: number[] = []
  for (let i = 0; i < 3700; i++) {
    const x = random(),
      y = random(),
      z = random()
    seeds.push(x, y, z, x, y, z)
  }
  drops.setAttribute('position', new T.Float32BufferAttribute(seeds, 3))
  const rain = new T.LineSegments(
    drops,
    material(
      `
    uniform float skyTime, breeze;
    varying float alpha;
    void main(){
      vec3 speed = vec3(breeze*7.,-21.,-1.6);
      vec3 p = mod(position*36.+skyTime*speed-cameraPosition+18.,36.)-18.;
      float end = mod(float(gl_VertexID),2.);
      p += end*speed*(.012+position.x*.009);
      float dist=length(p);
      alpha = (1.-end*.85)*smoothstep(1.3,3.,dist)*(1.-smoothstep(9.,18.,dist));
      gl_Position = projectionMatrix*vec4(mat3(viewMatrix)*p,1.);
    }`,
      `
    varying float alpha;
    void main(){
      gl_FragColor = vec4(.76,.91,1.,alpha*.83);
      #include <colorspace_fragment>
    }`,
    ),
  )
  rain.frustumCulled = false

  // A bent, rotating funnel with several speeds of wind and a veil of
  // spray at its foot. The same centre and height drive the updraft.
  const vortex = new T.Mesh(
    new T.CylinderGeometry(1, 1, 1, 48, 40, true),
    material(
      `
    uniform float skyTime, size;
    varying vec2 v;
    varying float sun;
    void main(){
      v=uv;
      float h = v.y;
      float angle = h*8.-skyTime*.84;
      vec3 p = position;
      float radius = .048+.055*h+.29*pow(h,5.)+.073*exp(-h*23.);
      radius *= 1.+.065*sin(h*40.-skyTime*4.+p.x);
      p.xz = p.xz*radius + vec2(sin(angle)*.047,cos(angle*.7)*.036)*sin(h*3.14);
      p.y = h;
      sun=.5+.5*dot(normal.xz,vec2(.86,-.5));
      gl_Position = projectionMatrix*modelViewMatrix*vec4(p*size,1.);
    }`,
      `
    varying vec2 v;
    varying float sun;
    uniform sampler2D field;
    uniform float skyTime, whirl, size;
    void main(){
      float u = v.x + skyTime*.51 - v.y*2.;
      float curl = texture2D(field,vec2(u,v.y*4.-skyTime*.44)).r;
      float bands=texture2D(field,vec2(u+curl*.2,v.y*13.-skyTime)).r;
      float w = smoothstep(.26,.72,.57*curl+.43*bands);
      vec3 dark=mix(vec3(.62,.38,.22),vec3(.016,.039,.124),step(100.,size));
      vec3 tint=mix(dark,vec3(.92,.95,1.),sun*.28+w*.29);
      float a=(.25+.64*w)*(1.-smoothstep(.78,1.,v.y))*smoothstep(.0,.045,v.y);
      gl_FragColor=vec4(tint,a*whirl);
      #include <colorspace_fragment>
    }`,
    ),
  )
  vortex.frustumCulled = false
  vortex.material.side = T.DoubleSide
  vortex.material.forceSinglePass = true
  // Leaves caught in a small whirlwind, pale spray in a storm. The
  // curved strips share one geometry and animate entirely on the GPU.
  const ribbons = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1, 12, 1),
    material(
      `
    uniform float skyTime,size;
    varying float light, fade;
    void main(){
      float id=float(gl_InstanceID);
      float seed=fract(id*.618);
      float t=fract(id*.077+skyTime*(.13+seed*.17));
      float wisp=step(.76, seed);
      float a=id+skyTime*(2.9-seed)+position.x*(.14+1.65*wisp);
      float h=.025+.79*t+position.x*(.016+.057*wisp);
      float angle=h*8.-skyTime*.84;
      float radius=.086+.09*seed+.19*pow(h,4.);
      vec2 axis = vec2(sin(angle)*.047,cos(angle*.7)*.036)*sin(h*3.14);
      vec3 p=vec3(0.,h,0.);
      p.xz=axis+radius*vec2(cos(a),sin(a));
      p.y+=position.y*(.004+.005*seed)*sin(uv.x*3.14);
      light=fract(id*.41);
      fade=sin(uv.x*3.14)*smoothstep(.0,.1,t)*(1.-smoothstep(.56,1.,t))*(1.-.59*wisp);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p*size,1.);
    }`,
      `
    uniform float size,whirl;
    varying float light,fade;
    void main(){
      vec3 tint = mix(vec3(.87,.28,.025),vec3(1.,.96,.44),light);
      if(size>100.) tint = mix(vec3(.29,.43,.57),vec3(.94,1.,1.),light);
      gl_FragColor=vec4(tint,fade*whirl);
      #include <colorspace_fragment>
    }`,
    ),
    120,
  )
  ribbons.material.side = T.DoubleSide
  ribbons.material.forceSinglePass = true
  ribbons.frustumCulled = false
  for (const [i, mesh] of [shafts, vortex, ribbons, billows, rain].entries()) {
    mesh.renderOrder = 20 + i
    group.add(mesh)
  }

  return (p: T.Vector3, outside: boolean) => {
    group.visible = outside
    if (!outside) return
    const { sky, funnel } = weather
    const cloudy = sky.cover > 0.01
    billows.visible = cloudy
    shafts.visible = cloudy && sky.shadow < 0.97 && shared.moon.value === 0
    if (cloudy) {
      banks.sort((a, b) => b.center.distanceToSquared(p) - a.center.distanceToSquared(p))
      let n = 0
      for (const [i, bank] of banks.entries()) {
        const { center: c, radius: r } = bank
        transform.makeScale(r * 0.95, bank.layer * 1.18, 1).setPosition(c.x + 0.75 * r, c.y, c.z)
        shafts.setMatrixAt(i, transform)
        for (const puff of puffs) {
          const w = r * puff.w
          transform
            .makeScale(w, w * 0.72, 1)
            .setPosition(c.x + r * puff.x, c.y + r * puff.y, c.z + r * puff.z)
          billows.setMatrixAt(n++, transform)
        }
      }
      shafts.instanceMatrix.needsUpdate = billows.instanceMatrix.needsUpdate = true
    }
    uniforms.breeze.value = sky.wind
    rain.visible = sky.rain > 0.01
    drops.setDrawRange(0, Math.round((sky.rain * drops.attributes.position.count) / 2) * 2)
    ribbons.visible = vortex.visible = funnel.strength > 0.01
    ribbons.position.copy(funnel.center)
    vortex.position.copy(funnel.center)
    uniforms.whirl.value = funnel.strength
    uniforms.size.value = funnel.height
  }
}
