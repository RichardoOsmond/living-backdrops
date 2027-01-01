// The meadow as a plain SVG, for wherever the shader doesn't play.

const WIDTH = 1440
const HEIGHT = 900

const hash = (i: number, k: number): number => {
  const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453

  return x - Math.floor(x)
}

const row = (wide: number, tall: number, seed: number, fill: string): string => {
  let d = ''
  for (let x = 0; x < WIDTH; x += wide) {
    const h = tall * (0.4 + 0.6 * hash(x, seed))
    const lean = (hash(x, seed + 1) - 0.5) * 36
    const top = Math.round(HEIGHT - h)
    d += `M${x - 2} ${HEIGHT}Q${x + 2} ${Math.round(HEIGHT - h / 2)} ${Math.round(x + lean)} ${top}Q${x + 7} ${Math.round(HEIGHT - h / 2)} ${x + wide + 2} ${HEIGHT}Z`
  }

  return `<path d="${d}" fill="${fill}"/>`
}

const GRASS =
  row(9, 126, 31, '#163324') + row(11, 92, 41, '#0f251a') + row(13, 58, 51, '#08160f')

const STARS = Array.from({ length: 24 }, (_, i) => {
  const x = Math.round(hash(i, 21) * WIDTH)
  const y = Math.round(hash(i, 22) * 420)
  // No star shows through the moon's dark side, in the scene or on the card.
  if (Math.hypot(x - 1180, y - 132) < 42 || Math.hypot(x * 0.45 - 540, y * 0.4 - 70) < 42) {
    return ''
  }

  return `<circle cx="${x}" cy="${y}" r="1.7" opacity="${(0.6 + 0.35 * hash(i, 23)).toFixed(2)}"/>`
}).join('')

const FLIES = Array.from({ length: 40 }, (_, i) => {
  const x = Math.round((0.03 + 0.94 * hash(i, 1)) * WIDTH)
  const y = Math.round((0.93 - 0.66 * hash(i, 2) ** 1.35) * HEIGHT)
  // Fainter down the middle, where the words are.
  const level = Math.abs(x - WIDTH / 2) < 400 ? 0.5 : 1
  const blink = (4.5 + 3 * hash(i, 8)).toFixed(1)
  const delay = (-8 * hash(i, 10)).toFixed(1)

  return `<g class="d${i % 4}"><g opacity="${level}"><circle class="f" style="animation-duration:${blink}s;animation-delay:${delay}s" cx="${x}" cy="${y}" r="${Math.round(28 + 11 * hash(i, 11))}"/></g></g>`
}).join('')

const STYLE = `
.f{fill:url(#glow);opacity:.8;animation:blink 6s ease-in-out infinite}
.d0{animation:a 31s ease-in-out infinite alternate}
.d1{animation:b 37s ease-in-out infinite alternate}
.d2{animation:a 43s ease-in-out infinite alternate-reverse}
.d3{animation:b 29s ease-in-out infinite alternate-reverse}
@keyframes blink{0%,100%{opacity:.9}50%{opacity:.26}}
@keyframes a{0%{transform:translate(-34px,14px)}50%{transform:translate(8px,-22px)}100%{transform:translate(38px,10px)}}
@keyframes b{0%{transform:translate(26px,-18px)}50%{transform:translate(-12px,16px)}100%{transform:translate(-36px,-8px)}}
`

/** The moon's lit part: its outer edge, then the ellipse the dark edge draws. */
const moonPath = (fill: number): string => {
  const edge = 0.8 - 1.8 * fill
  const r = 32

  return `M0 ${-r}A${r} ${r} 0 0 1 0 ${r}A${(Math.abs(edge) * r).toFixed(1)} ${r} 0 0 ${edge > 0 ? 0 : 1} 0 ${-r}Z`
}

const DEFS =
  '<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0.15" stop-color="#070b1d"/><stop offset="0.95" stop-color="#162630"/></linearGradient>' +
  '<radialGradient id="glow"><stop offset="0" stop-color="#eef7a0"/><stop offset="0.1" stop-color="#dbf26b" stop-opacity="0.9"/><stop offset="0.16" stop-color="#dbf26b" stop-opacity="0.28"/><stop offset="0.5" stop-color="#dbf26b" stop-opacity="0.06"/><stop offset="1" stop-color="#dbf26b" stop-opacity="0"/></radialGradient>' +
  '<radialGradient id="halo"><stop offset="0" stop-color="#b9c6e0" stop-opacity="0.16"/><stop offset="0.25" stop-color="#b9c6e0" stop-opacity="0.13"/><stop offset="0.5" stop-color="#b9c6e0" stop-opacity="0.06"/><stop offset="0.75" stop-color="#b9c6e0" stop-opacity="0.02"/><stop offset="1" stop-color="#b9c6e0" stop-opacity="0"/></radialGradient>' +
  '<radialGradient id="face"><stop offset="0" stop-color="#f0e7cd"/><stop offset="0.75" stop-color="#e3dac1"/><stop offset="1" stop-color="#b9b29f"/></radialGradient>' +
  '<radialGradient id="sea"><stop offset="0" stop-color="#77777a"/><stop offset="1" stop-color="#77777a" stop-opacity="0"/></radialGradient>' +
  `</defs><style>${STYLE}</style>`

// The seas, as x, y, size and darkness, from the moon's middle.
const SEAS = [
  [-12, -13, 16, 0.6],
  [3, -15, 12, 0.55],
  [12, -6, 13, 0.65],
  [-18, 0, 16, 0.55],
  [18, 2, 11, 0.5],
  [-8, 8, 12, 0.35],
] as const

const moonAt = (x: number, y: number, fill: number): string =>
  `<g transform="translate(${x} ${y}) rotate(26) scale(1.15)"><clipPath id="lit"><path d="${moonPath(fill)}"/></clipPath>` +
  `<circle r="120" fill="url(#halo)" opacity="${(0.35 + 0.65 * fill).toFixed(2)}"/>` +
  `<g clip-path="url(#lit)"><circle r="32" fill="url(#face)"/>` +
  SEAS.map(([cx, cy, r, dark]) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#sea)" opacity="${dark}"/>`).join('') +
  '</g></g>'

const GROUND =
  `<path d="M0 ${HEIGHT}V800Q240 770 520 812T1040 800T${WIDTH} 790V${HEIGHT}Z" fill="#0b1618"/>` +
  `${GRASS}${FLIES}`

/** The whole scene, with the moon `fill` full (0 a crescent, 1 full). */
export const meadowSvg = (fill: number): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${HEIGHT}" preserveAspectRatio="xMidYMid slice">${DEFS}` +
  `<rect width="${WIDTH}" height="${HEIGHT}" fill="url(#sky)"/><g fill="#c4d2f5">${STARS}</g>` +
  `${moonAt(1180, 132, fill)}${GROUND}</svg>`

/** The gallery's picture: one corner of the scene, close enough to read small. */
export const MEADOW_CARD =
  '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360" viewBox="800 540 640 360">' +
  `${DEFS}<rect x="800" y="540" width="640" height="360" fill="url(#sky)"/>` +
  `<g fill="#c4d2f5" transform="translate(800 540) scale(0.45 0.4)">${STARS}</g>` +
  `${moonAt(1340, 610, 0.45)}${GROUND}</svg>`
