import { tell } from './controls'

export function read<T>(name: string, fallback: T): T {
  try {
    const json = localStorage.getItem('fox-v1:' + name)
    if (json) return JSON.parse(json)
  } catch {
    /* Browser storage may be disabled. */
  }
  return fallback
}
export function save(name: string, value: unknown) {
  try {
    localStorage.setItem('fox-v1:' + name, JSON.stringify(value))
  } catch {
    tell('This browser could not save your changes.', 4800)
  }
}
