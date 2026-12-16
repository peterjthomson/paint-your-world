import * as T from 'three'
import { createElement, Heart, House, PawPrint, Pencil, Check } from 'lucide'
import { animalsById, Critters, type Critter } from './critters'
import { get, tell } from './controls'
import { chime } from './paint'
import { read, save } from './storage'
import './pets.css'

type Family = { names: Record<string, string>; active: string | null }

// This record is separate from the cottage, so trying on clothes, cancelling
// a purchase or loading a pre-pet save doesn't change the pet collection.
export class Pets {
  private family = read<Family>('pets', { names: {}, active: null })
  private dialog = get<HTMLDialogElement>('petBook')
  private card = get('invitation')
  private offered?: Critter
  private portraits = new Map<string, string>()
  private model = new Critters(1)
  private scene = new T.Scene()
  private cam = new T.OrthographicCamera(-0.636, 0.636, 0.636, -0.636, 0.01, 12)
  get active() {
    return animalsById.get(this.family.active ?? '')
  }
  get friends() {
    return Object.keys(this.family.names)
      .map((id) => animalsById.get(id))
      .filter((a): a is Critter => !!a)
  }
  has(a: Critter) {
    return Object.hasOwn(this.family.names, a.id)
  }
  name(a: Critter) {
    return this.family.names[a.id] || a.name
  }
  constructor(
    private renderer: T.WebGLRenderer,
    private changed: (animal: Critter, adopted: boolean) => void,
    decline: () => void,
  ) {
    const sun = new T.DirectionalLight(0xfff0d1, 2.2)
    sun.position.set(-3, 6, 4)
    this.scene.add(this.model.group, sun, new T.HemisphereLight(0xfffaff, 0xfcd4bf, 1.75))
    this.scene.background = new T.Color('#ffe5a8')
    this.cam.position.set(0.86, 1.57, 4)
    this.cam.lookAt(0, 0.793, 0.18)
    for (const pet of this.friends) this.portrait(pet)
    get('pets').onclick = () => this.open()
    get('later').onclick = () => {
      decline()
      this.offer()
    }
    get('adopt').onclick = () => {
      const pet = this.offered
      if (!pet || this.has(pet)) return
      this.family.names[pet.id] = pet.name
      this.select(pet, true)
      chime()
    }
  }
  // Generate once, before the next world render, using the same models and
  // WebGL context as the game. The HUD never needs a second animation loop.
  private portrait(a: Critter) {
    if (!this.portraits.has(a.id)) {
      this.model.begin()
      this.model.draw(a, new T.Vector3(), 0, 0, 0, 0.28, true, true)
      this.model.group.scale.setScalar(1 / a.scale)
      this.model.finish()
      const r = this.renderer,
        old = r.getViewport(new T.Vector4())
      const size = 128 / r.getPixelRatio()
      r.setViewport(0, 0, size, size)
      r.render(this.scene, this.cam)
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = 128
      canvas.getContext('2d')!.drawImage(r.domElement, 0, r.domElement.height - 128, 128, 128, 0, 0, 128, 128)
      r.setViewport(old)
      this.portraits.set(a.id, canvas.toDataURL())
    }
    return this.portraits.get(a.id)!
  }
  offer(pet?: Critter) {
    if (this.offered === pet) return
    this.offered = pet
    this.card.hidden = !pet
    if (!pet) return
    get<HTMLImageElement>('petImage').src = this.portrait(pet)
    get('petName').textContent = pet.name
    get('petKind').textContent = pet.species
  }
  private select(pet: Critter, adopted = false) {
    const home = !adopted && this.active === pet
    this.family.active = home ? null : pet.id
    this.offer()
    this.changed(pet, adopted)
    if (this.dialog.open) this.dialog.close()
    tell(
      home
        ? this.name(pet) + ' is at home'
        : adopted
          ? 'Welcome, ' + pet.name + '!'
          : this.name(pet) + ' is with you',
    )
    save('pets', this.family)
  }
  open() {
    const list = get('petList')
    list.replaceChildren()
    const friends = this.friends
    get('petHint').textContent = friends.length
      ? 'Walk with one friend at a time. Tap a wild animal to meet another.'
      : 'Look for a heart when an animal follows you, then choose Adopt pet. Try tapping an animal, or meet Biscuit at home.'
    for (const pet of friends) {
      const walking = pet === this.active
      const row = document.createElement('div')
      row.className = 'petRow'
      const img = new Image()
      img.src = this.portrait(pet)
      img.alt = ''
      const title = document.createElement('div')
      const name = document.createElement('strong')
      name.textContent = this.name(pet)
      const status = document.createElement('small')
      status.textContent = pet.species + ' · ' + (walking ? 'With you' : 'At home')
      title.append(name, status)
      const edit = document.createElement('button')
      edit.append(createElement(Pencil))
      edit.setAttribute('aria-label', 'Rename ' + this.name(pet))
      const action = document.createElement('button')
      action.append(createElement(walking ? House : PawPrint), walking ? 'Stay home' : 'Walk with me')
      action.onclick = () => this.select(pet)
      edit.onclick = () => {
        const form = document.createElement('form')
        const field = document.createElement('input')
        field.maxLength = 16
        field.required = true
        field.value = this.name(pet)
        field.setAttribute('aria-label', 'Pet name')
        const ok = document.createElement('button')
        ok.setAttribute('aria-label', 'Save name')
        ok.append(createElement(Check))
        form.append(field, ok)
        form.onsubmit = (e) => {
          e.preventDefault()
          const value = field.value.trim()
          if (!value) return
          this.family.names[pet.id] = value
          save('pets', this.family)
          this.open()
        }
        row.replaceChildren(img, form)
        field.select()
      }
      row.append(img, title, edit, action)
      list.append(row)
    }
    if (!this.dialog.open) this.dialog.showModal()
  }
}

get('adopt').prepend(createElement(Heart))
