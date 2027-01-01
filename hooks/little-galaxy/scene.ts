// The galaxy as a plain SVG, for wherever the shader doesn't play.
import { HEIGHT, WIDTH, cardScene, fullScene, hash, list } from '../svg'

const DEFS =
  '<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#070611"/><stop offset="1" stop-color="#0d091c"/></linearGradient>' +
  '<radialGradient id="rose"><stop offset="0" stop-color="#a24cc0" stop-opacity="0.34"/><stop offset="1" stop-color="#a24cc0" stop-opacity="0"/></radialGradient>' +
  '<radialGradient id="blue"><stop offset="0" stop-color="#3c52d8" stop-opacity="0.26"/><stop offset="1" stop-color="#3c52d8" stop-opacity="0"/></radialGradient>' +
  '<radialGradient id="core"><stop offset="0" stop-color="#ffe3c4"/><stop offset="0.1" stop-color="#f5b596" stop-opacity="0.75"/><stop offset="0.35" stop-color="#b56aa6" stop-opacity="0.28"/><stop offset="1" stop-color="#8a4fb0" stop-opacity="0"/></radialGradient>' +
  `<style>
.r{animation:r 440s linear infinite}
.t{animation:t 7s ease-in-out infinite alternate}
@keyframes r{100%{transform:rotate(-360deg)}}
@keyframes t{0%{opacity:.6}100%{opacity:1}}
</style>`

const SKY =
  `<rect width="${WIDTH}" height="${HEIGHT}" fill="url(#sky)"/><g fill="#d4d8ff">` +
  list(150, i => `<circle cx="${Math.round(hash(i, 21) * WIDTH)}" cy="${Math.round(hash(i, 22) * HEIGHT)}" r="${(0.8 + 0.9 * hash(i, 23) ** 3).toFixed(1)}" opacity="${(0.2 + 0.5 * hash(i, 24)).toFixed(2)}"/>`) +
  '</g>'

// Two arms at first, and the other four between them, one by one.
const TURNS = [0, 180, 60, 240, 120, 300]
const HUES = ['#a9baff', '#dcb0ff', '#ffdcc2']

const arm = (k: number): string => {
  // Each winds back as it goes out, by the same curve as the shader's.
  const spot = (r: number, stray: number): string => {
    const a = (6.4 * Math.sqrt(r / 900)) + stray

    return `cx="${Math.round(Math.cos(a) * r)}" cy="${Math.round(Math.sin(a) * r)}"`
  }

  return (
    `<g transform="rotate(${TURNS[k]})">` +
    list(18, i => {
      const r = 46 + i * 36

      return `<circle ${spot(r, 0)} r="${Math.round(40 + r * 0.13)}" fill="url(#${r < 290 ? 'rose' : 'blue'})" opacity="${(1 - r / 900).toFixed(2)}"/>`
    }) +
    list(46, n => {
      const i = n + k * 46
      const r = 36 + 800 * hash(i, 1) ** 1.25

      return `<circle ${spot(r, (hash(i, 2) + hash(i, 3) - 1) * 0.42)} r="${(1.2 + 2.2 * hash(i, 5) ** 3).toFixed(1)}" fill="${HUES[r < 150 ? 2 : i % 2]}" opacity="${(0.5 + 0.45 * hash(i, 6)).toFixed(2)}"/>`
    }) +
    '</g>'
  )
}

const ARMS = TURNS.map((_, k) => arm(k))

const galaxy = (x: number, y: number, scale: number, arms: number): string =>
  `<g transform="translate(${x} ${y}) rotate(-22) scale(${scale} ${(scale * 0.52).toFixed(3)})"><g class="r">${ARMS.slice(0, arms).join('')}</g><circle class="t" r="150" fill="url(#core)"/></g>`

/** The whole scene, with two arms at `full` 0 and six at 1. */
export const galaxySvg = (full: number): string =>
  fullScene(DEFS, SKY + galaxy(1195, 306, 1, 2 + Math.round(4 * full)))

export const GALAXY_CARD = cardScene(400, 270, DEFS, `${SKY}${galaxy(720, 450, 0.72, 4)}`)
