import type { Tool } from './plot'

// Miniature signs for the tool shelf, with the same roof and window shapes
// as the pieces in the neighbourhood.
const lawn = '<path fill="#83b66c" d="M4 36 24 26 46 35 25 46Z"/>'
const signs: Record<Tool, string> = {
  House:
    lawn +
    `<path fill="#f3bc82" d="M9 20h29v16l-15 5-14-5Z"/>
  <path fill="#fff2c8" d="m9 21 11-12 9 14v16l-20-4Z"/>
  <path fill="#ad5946" d="M33 16V5h5v16"/>
  <path fill="#ed704d" d="M5 23 18 6l15 3 11 15-15 3L18 12 9 24Z"/>
  <path fill="#477c78" d="M14 36v-8q4-6 8 0v9Z"/><path fill="#6fbed3" d="m33 28 4-1v5l-4 1Z"/><circle fill="#ffbf42" cx="18.5" cy="20.5" r="2.3"/>`,
  Tower:
    lawn +
    `<path fill="#ffdeac" d="M12 20v17Q24 46 36 37V20Z"/>
  <path fill="#cb8f6c" d="M11 23q13 5 26 0v-5H11Z"/>
  <path fill="#5b7faf" d="M24 5 8 19q16 8 32 0Z"/><path fill="#ef7452" d="M24 8V1l10 3-10 3"/>
  <path fill="#705963" d="M21 40v-7q3-6 6 0v7"/><path d="M17 26v3m13-3v3"/>`,
  Wall:
    lawn +
    `<path fill="#e0b992" d="M5 33V12l7 2v5l5 2v-6l8 2v5l5-2v-6l6-2v5l6-2v19l-18 8Z"/>
  <path fill="#fff0cf" d="m5 12 16-5 6 1-15 6Zm12 3 17-6 7 2-16 6Z"/>
  <path fill="#a77668" d="m25 23 17-8v19l-18 8Z"/><path d="m6 23 18 6 17-7m-31 3v8m9-6v11m12-11v7m6-10v7"/>`,
  Path: `<path fill="#98c46a" d="M3 28 26 7 45 20 18 44Z"/>
  <path fill="#f9cd8f" d="M5 35Q5 23 24 22T31 8l7-2q14 19-6 22T21 45Z"/>
  <path d="m8 29 14 6m-2-12 5 7m9-12 7 2" fill="none"/><path stroke="#528c46" d="m12 17 2 4 1-7m19 22 1 4 5-6"/>`,
  Tree:
    lawn +
    `<path fill="#945b3f" d="M21 39V21h6v18Z"/>
  <path fill="#4e9358" d="M22 32C4 38 2 21 10 17 7 5 21 3 25 9 35 2 44 12 38 18 51 29 35 37 22 32Z"/>
  <path fill="#9ac34c" d="M10 20C3 10 14 5 18 7 23-4 36 4 34 12c8 8-4 15-10 9-3 5-12 5-14-1Z"/><path fill="none" d="m17 26 7 7 6-8"/>`,
  Flowers:
    lawn +
    `<path d="M24 39V13m0 25L12 20m12 18 13-15"/><path fill="#579842" d="M24 38q-12-1-17-10 13 0 17 10 7-10 17-9-7 10-17 9Z"/>
  <circle fill="#f58685" cx="11" cy="20" r="7"/><circle fill="#f9eff0" cx="37" cy="21" r="7"/>
  <path fill="#ffac24" d="M18 17Q7 10 18 7q6-12 11 0 12 3 0 10-2 10-11 0Z"/><circle fill="#fff3a2" cx="23" cy="12" r="4"/>`,
  Height: `<path fill="#efa45f" d="m6 30 13-5 12 5v9l-12 5-13-6Z"/><path fill="#ffe0ab" d="m6 30 13 5 12-5-12-5Z"/>
  <path fill="#7cb8ac" d="m6 13 13-6 12 6v8l-12 6-13-6Z"/><path fill="#d3f6d6" d="m6 13 13 5 12-5-12-6Z"/>
  <path fill="none" stroke-width="3.1" d="M39 6v33m-5-28 5-6 5 6m-10 23 5 6 5-6"/>`,
  Erase: `<path fill="#f5969b" d="m5 27 21-21q2-3 5 0l12 12q2 2-1 5L24 41H16L5 31Z"/>
  <path fill="#ffefda" d="m5 27 10-10 18 15-9 9h-8L5 31Z"/><path d="M23 41h20" stroke-width="3"/>`,
  Orbit: `<circle cx="24" cy="23" r="14" fill="#8bcbc4"/><path d="M23 9c-7 5-7 24 1 28 8-7 8-22-1-28Z" fill="#c4ede1"/>
  <path d="M9 22C-9 38 40 44 45 28q1-5-6-7" fill="none" stroke-width="3"/><path fill="#efa540" d="M2 28 12 17l2 14Z"/>`,
}
export function sign(tool: Tool) {
  return `<svg viewBox="0 0 48 48" stroke="#593f36" stroke-width="1.85" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${signs[tool]}</svg>`
}
