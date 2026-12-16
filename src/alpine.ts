// The terrain decoder compresses heights slightly. Use the same snow line
// and cliff shading on both the local terrain and the distant mountains.
export const treeLine = 3650

export function alpine(point: string, grain: string) {
  return `
    if (${point}.y > ${treeLine}.) {
      float rise = smoothstep(${treeLine}., 4900., ${point}.y);
      vec3 slope = normalize(cross(dFdx(${point}), dFdy(${point})));
      if (slope.y < 0.) slope = -slope;
      float ice = smoothstep(.64, .88, slope.y + (${grain}) * .27);
      float sunward = max(0., dot(slope, normalize(vec3(-.8,.64,.31))));
      vec3 rock = vec3(.17,.21,.31) * (.58 + sunward);
      vec3 snow = mix(vec3(.42,.59,.85), vec3(1.2,1.16,1.09), sunward);
      outgoingLight = mix(outgoingLight, mix(rock,snow,ice) * (1. + (${grain}) * .25), rise);
    }`
}
