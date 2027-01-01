// The pool as a plain SVG, for wherever the shader doesn't play.
import { HEIGHT, WIDTH, cardScene, fullScene, hash, list } from '../svg'

const DEFS =
  '<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#080818"/><stop offset="0.5" stop-color="#171232"/></linearGradient>' +
  '<linearGradient id="sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b3c4b"/><stop offset="1" stop-color="#08203a"/></linearGradient>' +
  '<radialGradient id="glow"><stop offset="0" stop-color="#3fd6cf" stop-opacity="0.34"/><stop offset="1" stop-color="#3fd6cf" stop-opacity="0"/></radialGradient>' +
  `<style>
.j{animation:j 19s ease-in-out infinite alternate}
.t{opacity:.7;animation:t 7s ease-in-out infinite alternate}
.w{animation:w 15s ease-in-out infinite alternate}
@keyframes j{0%{transform:translate(-8px,14px)}100%{transform:translate(10px,-16px)}}
@keyframes t{0%{opacity:.35}100%{opacity:.9}}
@keyframes w{0%{transform:translateX(-90px)}100%{transform:translateX(0)}}
</style>`

const SKY =
  `<rect width="${WIDTH}" height="${HEIGHT}" fill="url(#sky)"/><g fill="#ccd6ff">` +
  list(34, i => `<circle cx="${Math.round(hash(i, 21) * WIDTH)}" cy="${Math.round(hash(i, 22) * 330)}" r="1.5" opacity="${(0.35 + 0.4 * hash(i, 23)).toFixed(2)}"/>`) +
  '</g>'

const sea = (top: number): string => {
  let crest = `M-100 ${top}Q-10 ${top - 16} 80 ${top}`
  for (let x = 260; x <= WIDTH + 280; x += 180) {
    crest += `T${x} ${top}`
  }

  return (
    `<g class="w"><path d="${crest}V${HEIGHT}H-100Z" fill="url(#sea)"/><path d="${crest}" fill="none" stroke="#2f97a0" stroke-width="3" opacity="0.75"/></g>`
  )
}

const plankton = (top: number): string =>
  list(4, group => {
    const specks = list(42, k => {
      const i = k + group * 42
      const x = hash(i, 1) * WIDTH
      const isText = Math.abs(x - WIDTH / 2) < 380

      return `<circle cx="${Math.round(x)}" cy="${Math.round(top + 24 + hash(i, 2) * (HEIGHT - top - 40))}" r="${(1 + 1.5 * hash(i, 3)).toFixed(1)}" fill="${hash(i, 4) > 0.5 ? '#6df0da' : '#5c9dff'}" opacity="${isText ? 0.4 : 0.85}"/>`
    })

    return `<g class="t" style="animation-delay:${-2.1 * group}s">${specks}</g>`
  })

const jelly = (x: number, y: number, r: number, turn: number, hue: string): string =>
  `<g transform="translate(${x} ${y}) rotate(${turn})"><g class="j" style="animation-delay:${-(x % 17)}s">` +
  `<circle r="${r * 2.1}" fill="url(#glow)"/>` +
  `<path d="M${-r} 0A${r} ${r * 1.05} 0 0 1 ${r} 0Q${r * 0.75} ${r * 0.18} ${r * 0.5} 0T0 0T${-r * 0.5} 0T${-r} 0Z" fill="${hue}" fill-opacity="0.34" stroke="${hue}" stroke-width="1.6" stroke-opacity="0.85"/>` +
  `<ellipse cy="${-r * 0.42}" rx="${r * 0.4}" ry="${r * 0.26}" fill="${hue}" opacity="0.5"/><g fill="none" stroke="${hue}" stroke-width="1.5" opacity="0.55">` +
  list(5, k => {
    const from = ((k - 2) * r * 0.34).toFixed(1)
    const s = k % 2 ? 1 : -1

    return `<path d="M${from} 3q${6 * s} ${r * 0.5} 0 ${r}t${-3 * s} ${r * (0.5 + 0.1 * k)}"/>`
  }) +
  '</g></g></g>'

const rock = (x: number): number => {
  const u = x / WIDTH
  const ease = (t: number): number => {
    const c = Math.min(1, Math.max(0, t))

    return (c * c * (3 - 2 * c)) ** 1.5
  }

  return HEIGHT - 24 - 225 * ease((0.3 - u) / 0.3) - 180 * ease((u - 0.72) / 0.28) - 9 * Math.sin(x * 0.021) - 6 * Math.sin(x * 0.047 + 2)
}

const weed = (wide: number, tall: number, seed: number, root: string, tip: string, id: string): string => {
  let d = ''
  for (let x = 0; x < WIDTH; x += wide) {
    const u = x / WIDTH
    const side = Math.max(1 - u / 0.3, (u - 0.72) / 0.25)
    if (side > 0.08) {
      const foot = Math.round(rock(x) + 30)
      const top = Math.round(foot - 30 - tall * (0.3 + 0.7 * hash(x, seed)) * Math.min(1, side * 1.5))
      const lean = Math.round((hash(x, seed + 1) - 0.5) * 40)
      const mid = Math.round((foot + top) / 2)
      d += `M${x - 6} ${foot}Q${x - 8} ${mid} ${x + lean} ${top}Q${x + 9} ${mid} ${x + 6} ${foot}Z`
    }
  }

  return `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${tip}"/><stop offset="1" stop-color="${root}"/></linearGradient><path d="${d}" fill="url(#${id})"/>`
}

const FLOOR = (() => {
  let ridge = `M0 ${Math.round(rock(0))}`
  for (let x = 20; x <= WIDTH; x += 20) {
    ridge += `L${x} ${Math.round(rock(x))}`
  }

  return (
    weed(25, 180, 71, '#0b3236', '#2a8a78', 'wa') +
    weed(33, 120, 81, '#18203c', '#7a50a8', 'wb') +
    `<path d="${ridge}V${HEIGHT}H0Z" fill="#0a1622"/><path d="${ridge}" fill="none" stroke="#226070" stroke-width="3" stroke-linejoin="round"/>`
  )
})()

const JELLIES =
  jelly(335, 430, 36, 6, '#4fc3e8') +
  jelly(250, 540, 30, -8, '#8a6ff0') +
  jelly(1115, 400, 32, -6, '#4fc3e8') +
  jelly(1195, 560, 38, 9, '#8a6ff0')

/** The whole scene, the tide as high as `full` (0 to 1) has brought it. */
export const poolSvg = (full: number): string => {
  const top = Math.round(HEIGHT * (0.36 - 0.27 * full))

  return fullScene(DEFS, SKY + sea(top) + plankton(top) + JELLIES + FLOOR)
}

export const POOL_CARD = cardScene(
  0,
  540,
  DEFS,
  `<g transform="translate(0 240)">${SKY}${sea(380)}</g>${plankton(600)}` +
    jelly(300, 690, 42, 6, '#4fc3e8') +
    jelly(455, 745, 50, -8, '#9a7ff5') +
    jelly(575, 680, 30, 10, '#4fc3e8') +
    FLOOR,
)
