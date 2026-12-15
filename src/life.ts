import { read, save } from './storage'

export const animals = {
  Fox: '#df6929',
  Cat: '#8a889d',
  Dog: '#c78a59',
  'Polar bear': '#fff7e6',
  Penguin: '#384963',
  Lemur: '#958c88',
  Tiger: '#f38b2e',
  Cheetah: '#ecb65f',
}
export type Animal = keyof typeof animals
export type Look = {
  animal: Animal
  fur: string
  outfit: 'Robe' | 'Coat' | 'Dress' | 'Sailor'
  cloth: string
  shoes: string
  hat: 'None' | 'Beret' | 'Crown'
}
export const catalogue = {
  Sofa: { w: 3, d: 1.5, price: 0 },
  Wardrobe: { w: 2, d: 1, price: 0 },
  Lamp: { w: 1, d: 1, price: 0 },
  Fern: { w: 1, d: 1, price: 0 },
  Bookshelf: { w: 2, d: 1, price: 35 },
  Tea: { w: 1.5, d: 1.5, price: 20 },
  Chair: { w: 1.5, d: 1.5, price: 25 },
  Bed: { w: 2, d: 3, price: 50 },
  Flowers: { w: 1, d: 1, price: 15 },
  Gramophone: { w: 1, d: 1, price: 45 },
}
export type Item = keyof typeof catalogue
export type Placeable = { x: number; z: number; turn: number }
export type Layout = Partial<Record<Item, Placeable>>
export const items = Object.keys(catalogue) as Item[]
export const starter: Layout = {
  Sofa: { x: -1, z: -2.5, turn: 0 },
  Wardrobe: { x: -4, z: -3, turn: 0 },
  Lamp: { x: 1.5, z: -2.5, turn: 0 },
  Fern: { x: 4, z: 0, turn: 3 },
}
export function extent(item: Item, turn: number) {
  const { w, d } = catalogue[item]
  return turn % 2 ? { x: d / 2, z: w / 2 } : { x: w / 2, z: d / 2 }
}
export function fits(layout: Layout, item: Item, p: Placeable) {
  const size = extent(item, p.turn)
  if (Math.abs(p.x) + size.x > 5 || Math.abs(p.z) + size.z > 3.75) return false
  // Keep the entrance and the player's starting position open.
  if (Math.abs(p.x) < size.x + 0.85 && p.z + size.z > 1.55) return false
  return !items.some((other) => {
    const q = layout[other]
    if (!q || other === item) return false
    const box = extent(other, q.turn)
    return Math.abs(q.x - p.x) < size.x + box.x && Math.abs(q.z - p.z) < size.z + box.z
  })
}

type Life = {
  look: Look
  coins: number
  walked: number
  owned: (Item | 'Crown' | 'Bunting')[]
  bunting?: boolean
  homeId?: string
  colours: { Roof: string; Door: string; Walls: string }
  layout: Layout
  lit: boolean
}
export const life = read<Life>('life', {
  look: { animal: 'Fox', fur: animals.Fox, outfit: 'Robe', cloth: '#263f70', shoes: '#773e30', hat: 'None' },
  coins: 100,
  walked: 0,
  owned: items.filter((item) => !catalogue[item].price),
  colours: { Roof: '#cc4945', Door: '#147975', Walls: '#f5d5a6' },
  layout: structuredClone(starter),
  lit: true,
})
export function keep() {
  save('life', life)
}
