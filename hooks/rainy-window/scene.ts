// The window as a plain SVG, for wherever the shader doesn't play.
import { HEIGHT, WIDTH, cardScene, fullScene, hash, list } from '../svg'

const HUES = ['#e08a35', '#d0402c', '#37a2b8', '#d3bf98']

const DEFS =
  '<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#10152c"/><stop offset="0.8" stop-color="#33223a"/></linearGradient>' +
  '<linearGradient id="text"><stop offset="0.1" stop-opacity="0"/><stop offset="0.38" stop-opacity="0.45"/><stop offset="0.62" stop-opacity="0.45"/><stop offset="0.9" stop-opacity="0"/></linearGradient>' +
  HUES.map(
    (hue, i) =>
      `<radialGradient id="l${i}"><stop offset="0" stop-color="${hue}" stop-opacity="0.5"/><stop offset="0.72" stop-color="${hue}" stop-opacity="0.66"/><stop offset="1" stop-color="${hue}" stop-opacity="0"/></radialGradient>`,
  ).join('') +
  `<style>
.r{animation:r 14s ease-in infinite}
.l{animation:l 9s ease-in-out infinite alternate}
@keyframes r{0%{transform:translateY(-60px)}30%{transform:translateY(20px)}45%{transform:translateY(40px)}100%{transform:translateY(620px)}}
@keyframes l{0%{opacity:.8}100%{opacity:1}}
</style>`

const skyline = (wide: number, tall: number, seed: number, fill: string): string => {
  let out = ''
  for (let i = 0; i * wide < WIDTH; i++) {
    const h = Math.round(tall * (0.5 + 0.7 * hash(i, seed)))
    out += `<rect x="${i * wide}" y="${HEIGHT - h}" width="${wide + 1}" height="${h}" fill="${fill}"/>`
    for (let k = 0; k < 7; k++) {
      const x = Math.round(i * wide + 10 + hash(k + i * 9, seed + 1) * (wide - 28))
      const y = Math.round(HEIGHT - h + 16 + hash(k + i * 9, seed + 2) * (h - 30))
      out += `<rect x="${x}" y="${y}" width="9" height="12" rx="2" fill="#a8743a" opacity="0.5"/>`
    }
  }

  return out
}

const CITY =
  `<rect width="${WIDTH}" height="${HEIGHT}" fill="url(#sky)"/>` +
  skyline(128, 520, 3, '#15162a') +
  skyline(94, 330, 13, '#0d0f1d') +
  '<g class="l">' +
  list(34, i => {
    const x = Math.round(hash(i, 11) * WIDTH)
    const y = Math.round(HEIGHT * (0.97 - 0.62 * hash(i, 12) ** 1.3))

    return `<circle cx="${x}" cy="${y}" r="${Math.round(16 + 30 * hash(i, 13))}" fill="url(#l${Math.floor(hash(i, 14) * 4)})" opacity="${(0.55 + 0.45 * hash(i, 15)).toFixed(2)}"/>`
  }) +
  '</g>'

const BEADS =
  '<g fill="#b9c8dc">' +
  list(150, i => {
    const r = 1.2 + 3.4 * hash(i, 23) ** 2

    return `<ellipse cx="${Math.round(hash(i, 21) * WIDTH)}" cy="${Math.round(hash(i, 22) * HEIGHT)}" rx="${r.toFixed(1)}" ry="${(r * 1.15).toFixed(1)}" opacity="${(0.14 + 0.2 * hash(i, 24)).toFixed(2)}"/>`
  }) +
  '</g>'

const runner = (x: number, y: number, r: number, tail: number): string =>
  `<path d="M${x} ${y - tail}V${y}" stroke="#05070f" stroke-width="${r * 1.7}" stroke-linecap="round" opacity="0.4"/>` +
  `<path d="M${x} ${y - r * 2.6}C${x + r} ${y - r} ${x + r} ${y + r} ${x} ${y + r}C${x - r} ${y + r} ${x - r} ${y - r} ${x} ${y - r * 2.6}Z" fill="#8fa3be" opacity="0.62"/>` +
  `<circle cx="${x - r * 0.3}" cy="${y - r * 0.4}" r="${(r * 0.26).toFixed(1)}" fill="#fff" opacity="0.7"/>`

const RUNNERS = list(15, i => {
  const x = Math.round((i + 0.2 + 0.6 * hash(i, 31)) * (WIDTH / 15))
  const y = Math.round(90 + 480 * hash(i, 32))

  return `<g class="r" style="animation-duration:${(11 + 9 * hash(i, 33)).toFixed(1)}s;animation-delay:${(-18 * hash(i, 34)).toFixed(1)}s">${runner(x, y, Math.round(4 + 3 * hash(i, 35)), 120)}</g>`
})

/** The whole scene, the mist as far up the glass as `full` (0 to 1) has come. */
export const windowSvg = (full: number): string => {
  const line = 1 - full * 1.1

  return fullScene(
    DEFS +
      `<linearGradient id="mist" x1="0" y1="0" x2="0" y2="1"><stop offset="${Math.max(0, line - 0.15).toFixed(2)}" stop-color="#5a6a86" stop-opacity="0.08"/><stop offset="${Math.min(1, Math.max(0.01, line + 0.1)).toFixed(2)}" stop-color="#4c5a74" stop-opacity="0.36"/></linearGradient>`,
    `${CITY}<rect width="${WIDTH}" height="${HEIGHT}" fill="url(#mist)"/>${BEADS}${RUNNERS}<rect width="${WIDTH}" height="${HEIGHT}" fill="url(#text)"/>`,
  )
}

const lamp = (x: number, y: number, r: number, hue: number): string =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#l${hue})"/>`

export const WINDOW_CARD = cardScene(
  800,
  520,
  DEFS,
  `${CITY}${lamp(900, 760, 52, 0)}${lamp(985, 690, 40, 1)}${lamp(1120, 740, 58, 2)}${lamp(1040, 830, 46, 0)}${lamp(1235, 660, 44, 0)}${lamp(1330, 770, 54, 1)}${lamp(1400, 640, 38, 3)}${lamp(850, 620, 32, 3)}` +
    `<rect width="${WIDTH}" height="${HEIGHT}" fill="#56657f" opacity="0.08"/>${BEADS}` +
    runner(880, 700, 11, 210) +
    runner(1012, 610, 9, 110) +
    runner(1165, 790, 12, 290) +
    runner(1290, 650, 9, 150) +
    runner(1385, 740, 11, 240),
)
