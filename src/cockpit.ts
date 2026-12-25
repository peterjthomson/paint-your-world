import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { texture } from './art'

// Mounted in the aircraft, so looking to either side reveals the wings
// and the instruments remain fixed to the fuselage through a roll.
export function cockpit() {
  const group = new T.Group()
  group.visible = false
  const housing = new T.Mesh(
    new RoundedBoxGeometry(0.98, 0.42, 0.22, 4, 0.105),
    new T.MeshStandardMaterial({ color: 0x233a47, roughness: 0.5 }),
  )
  housing.position.set(0, 1.452, 0.543)
  group.add(housing)
  const rim = new T.Mesh(
    new RoundedBoxGeometry(1, 0.44, 0.19, 4, 0.095),
    new T.MeshStandardMaterial({ color: 0xf5b548, roughness: 0.35 }),
  )
  rim.position.copy(housing.position)
  rim.position.z += 0.035
  group.add(rim)
  const faces = ['km/h', 'level', 'm'].map((unit, i) => {
    const dial = texture(256, (c) => {
      const circle = (radius: number, colour: string) => {
        c.beginPath()
        c.fillStyle = colour
        c.arc(0, 0, radius, 0, Math.PI * 2)
        c.fill()
      }
      c.translate(128, 128)
      circle(128, '#0c202c')
      circle(122, '#c8e5e1')
      circle(114, '#152f40')
      if (i === 1) {
        circle(108, '#56add4')
        c.clip()
        c.fillStyle = '#b66f4a'
        c.fillRect(-110, 0, 220, 110)
        c.fillStyle = '#fff8dc'
        c.fillRect(-110, -2, 220, 4)
        for (const y of [-56, -28, 28, 56]) c.fillRect(-25, y, 50, 3)
      } else {
        c.fillStyle = '#efffde'
        c.font = '900 28px Nunito'
        c.textAlign = 'center'
        c.fillText(unit, 0, 75)
        c.rotate(-2.35)
        for (let j = 0; j <= 28; j++) {
          const major = j % 4 === 0
          c.fillStyle = j > 23 ? '#ff7756' : '#e9faf9'
          c.fillRect(major ? -3 : -2, -103, major ? 6 : 4, major ? 23 : 11)
          c.rotate(4.7 / 28)
        }
      }
    })
    const face = new T.Mesh(
      new T.CircleGeometry(i === 1 ? 0.127 : 0.105, 64),
      new T.MeshBasicMaterial({ map: dial }),
    )
    face.rotation.y = Math.PI
    face.position.set((1 - i) * 0.27, 1.515, 0.429)
    const needle = new T.Group()
    needle.position.copy(face.position)
    needle.position.z -= 0.006
    const pin = new T.Mesh(new T.CircleGeometry(0.015, 24), new T.MeshBasicMaterial({ color: 0xffefd3 }))
    pin.rotation.y = Math.PI
    pin.position.z = -0.007
    const line = new T.Mesh(
      new T.BoxGeometry(i === 1 ? 0.18 : 0.008, i === 1 ? 0.011 : 0.098, 0.005),
      new T.MeshBasicMaterial({ color: i === 1 ? 0xffbf29 : 0xff6233 }),
    )
    if (i !== 1) line.position.y = 0.032
    needle.add(pin, line)
    group.add(face, needle)
    return { face, needle }
  })
  // Tip the instrument faces back towards the pilot, above the cowling.
  group.scale.setScalar(0.82)
  group.rotation.x = 0.52
  const pivot = new T.Vector3(0, 1.515, 0.429).multiplyScalar(0.82).applyQuaternion(group.quaternion)
  group.position.set(0, 1.68, 0.305).sub(pivot)
  function update(speed: number, height: number, bank: number) {
    faces[0].needle.rotation.z = -2.35 + 4.7 * Math.min(1, (speed * 3.6) / 400)
    faces[1].face.rotation.order = 'YXZ'
    faces[1].face.rotation.z = bank
    faces[2].needle.rotation.z = -2.35 + 4.7 * Math.min(1, height / 350)
  }
  return { group, update }
}
