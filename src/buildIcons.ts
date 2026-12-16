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
  Planters:
    lawn +
    `<path d="M14 32V12m0 13L7 20m7 4 6-4" fill="none" stroke="#397244" stroke-width="3"/>
    <path fill="#f27084" d="M9 16C1 16 2 7 9 8c1-7 10-7 10 0 7-1 8 8 0 8 0 7-10 7-10 0Z"/><circle fill="#ffdf68" cx="14" cy="12" r="4"/>
    <path fill="#76a943" d="M32 20C22 16 22 6 31 11c-2-12 11-8 5 0 12-5 10 6-4 9Z"/>
    <ellipse fill="#f88a27" cx="33" cy="23" rx="11" ry="8"/><ellipse fill="#ffb737" cx="33" cy="23" rx="5" ry="8"/>
    <path fill="#b76c46" d="M5 28h38l-2 12H7Z"/><path fill="#f4bd79" d="M3 26h42v5H3Z"/>
    <path d="M12 35h2m20 0h2" stroke-width="3"/>`,
  Garden:
    lawn +
    `<path d="M19 37V18a7 7 0 0 1 14 0v19" fill="none" stroke="#965332" stroke-width="4"/>
    <path fill="#59a35d" d="M12 29C3 26 6 19 10 18 3 9 14 7 17 9 15 1 26 1 28 6 36 2 39 9 38 13 46 15 43 23 38 24l-4-2q0-10-9-10T17 28Z"/>
    <path fill="#f28962" d="M5 30h16v9H7ZM29 31h15l-2 8H30Z"/>
    <g fill="#ff8990"><circle cx="13" cy="12" r="4"/><circle cx="35" cy="12" r="4"/><circle cx="9" cy="28" r="4"/><circle cx="36" cy="28" r="4"/></g>
    <circle cx="23" cy="7" r="4" fill="#ffc246"/><path stroke="#fff2ce" d="m23 37 4 1m-5 4 6 1"/>`,
  Playground:
    lawn +
    `<path d="M7 36 13 16h11v21M9 29h10M11 23h9m-5 14 6-21" stroke-width="2.8" fill="none"/>
    <path fill="#65bfb9" d="M10 16h17v6H10z"/><path fill="#ec6340" d="M17 20h10c8 0 5 13 17 13v5c-18 1-13-13-24-13Z"/>
    <path fill="none" d="M10 16V9m16 7V9"/><path d="M5 11 17 2l14 9Z" fill="#ffc441"/>
    <path d="M22 20c11 1 6 15 20 15" stroke="#ffc04e" stroke-width="2.5" fill="none"/>`,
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
