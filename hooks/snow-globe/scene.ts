// The globe as a plain SVG, for wherever the shader doesn't play.
import { HEIGHT, WIDTH, cardScene, fullScene, hash, list } from '../svg'

const DEFS =
  '<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#080d1d"/><stop offset="0.85" stop-color="#202f4d"/></linearGradient>' +
  '<linearGradient id="peak" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#26344f"/><stop offset="0.5" stop-color="#131d33"/></linearGradient>' +
  '<linearGradient id="far" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2f405e"/><stop offset="0.5" stop-color="#1c273e"/></linearGradient>' +
  '<linearGradient id="snow" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4c6287"/><stop offset="0.45" stop-color="#263552"/></linearGradient>' +
  '<radialGradient id="warm"><stop offset="0" stop-color="#ffab55" stop-opacity="0.32"/><stop offset="1" stop-color="#ffab55" stop-opacity="0"/></radialGradient>' +
  '<radialGradient id="glass" gradientUnits="userSpaceOnUse" cx="720" cy="450" r="820" gradientTransform="translate(0 162) scale(1 0.64)"><stop offset="0.96" stop-color="#03050c" stop-opacity="0"/><stop offset="0.985" stop-color="#8fb0e0" stop-opacity="0.12"/><stop offset="1" stop-color="#03050c" stop-opacity="0.4"/></radialGradient>' +
  `<style>
.f{animation:f 20s linear infinite}
.s{animation:s 9s ease-in-out infinite alternate}
@keyframes f{0%{transform:translateY(-920px)}100%{transform:translateY(20px)}}
@keyframes s{0%{transform:translateX(-14px)}100%{transform:translateX(14px)}}
</style>`

const pine = (x: number, foot: number, h: number, dark: string, pale: string): string => {
  let body = `<rect x="${x - Math.round(h * 0.022)}" y="${Math.round(foot - h * 0.1)}" width="${Math.round(h * 0.045) + 1}" height="${Math.round(h * 0.14)}" fill="${dark}"/>`
  for (let k = 0; k < 5; k++) {
    const low = Math.round(foot - h * (0.07 + k * 0.19))
    const top = Math.round(low - h * (0.19 + 0.06 * (1 - k / 5)))
    const half = Math.round(h * 0.27 * (1 - k * 0.19))
    const drop = Math.round(h * 0.03)
    body +=
      `<path d="M${x} ${top}L${x + half} ${low}Q${x} ${low - drop * 2} ${x - half} ${low}Z" fill="${dark}"/>` +
      `<path d="M${x - half} ${low}L${x - Math.round(half * 0.45)} ${Math.round(low + (top - low) * 0.55)}L${x - Math.round(half * 0.42)} ${low - drop}ZM${x + half} ${low}L${x + Math.round(half * 0.45)} ${Math.round(low + (top - low) * 0.55)}L${x + Math.round(half * 0.42)} ${low - drop}Z" fill="${pale}"/>`
  }

  return body
}

const cabin = (x: number, y: number, scale: number): string =>
  `<g transform="translate(${x} ${y}) scale(${scale})"><circle cy="-20" r="110" fill="url(#warm)"/>` +
  '<rect x="18" y="-62" width="10" height="24" fill="#1d1519"/><rect x="17" y="-65" width="12" height="5" rx="2" fill="#4d6186"/>' +
  '<rect x="-33" y="-34" width="66" height="36" fill="#1a1318"/><path d="M-44 -32L0 -64L44 -32Z" fill="#1a1318"/>' +
  '<path d="M-46 -31L0 -66L46 -31L39 -31L0 -57L-39 -31Z" fill="#5a7099"/>' +
  '<g fill="#eba048"><rect x="-21" y="-26" width="14" height="14" rx="1"/><rect x="7" y="-26" width="14" height="14" rx="1"/></g>' +
  '<path d="M-14 -26V-12M-21 -19H-7M14 -26V-12M7 -19H21" stroke="#1a1318" stroke-width="1.6"/></g>'

const SKY =
  `<rect width="${WIDTH}" height="${HEIGHT}" fill="url(#sky)"/>` +
  `<path d="M0 640L90 570L170 620L290 545L400 615L520 580L640 625L770 555L880 620L1010 585L1120 630L1240 560L1340 610L${WIDTH} 570V${HEIGHT}H0Z" fill="url(#peak)" stroke="#2c3c5a" stroke-width="2"/>`

const flake = (i: number, x: number): string => {
  const near = hash(i, 3)
  const isText = Math.abs(x - WIDTH / 2) < 380

  return (
    `<g class="f" style="animation-duration:${(34 - 17 * near).toFixed(1)}s;animation-delay:${(-34 * hash(i, 4)).toFixed(1)}s"><g class="s" style="animation-delay:${(-9 * hash(i, 5)).toFixed(1)}s">` +
    `<circle cx="${x}" cy="${HEIGHT}" r="${(1.3 + 2.6 * near * near).toFixed(1)}" opacity="${((0.4 + 0.45 * near) * (isText ? 0.5 : 1)).toFixed(2)}"/></g></g>`
  )
}

/** The whole scene, the snow as deep as `full` (0 to 1) has made it. */
export const globeSvg = (full: number): string => {
  const ground = Math.round(HEIGHT * (0.95 - 0.16 * full))
  const hill = Math.round(HEIGHT * (0.885 - 0.11 * full))

  return fullScene(
    DEFS,
    SKY +
      list(26, i => (hash(i, 63) < 0.2 ? '' : pine(Math.round((i + 0.3 + 0.5 * hash(i, 62)) * (WIDTH / 26)), hill + 8, Math.round(62 + 50 * hash(i, 61)), '#0c1722', '#2b3c58'))) +
      cabin(1296, hill + 2, 1) +
      `<path d="M0 ${hill + 6}Q260 ${hill - 22} 520 ${hill + 4}T1040 ${hill}T${WIDTH} ${hill - 4}V${HEIGHT}H0Z" fill="url(#far)"/>` +
      list(8, i => {
        const x = Math.round((i + 0.25 + 0.5 * hash(i, 72)) * (WIDTH / 8))

        // None in front of the cabin.
        return Math.abs(x - 1296) < 90 ? '' : pine(x, ground + 10, Math.round(110 + 80 * hash(i, 71)), '#08101a', '#3c5072')
      }) +
      `<path d="M0 ${ground}Q220 ${ground - 20} 460 ${ground + 4}T960 ${ground - 4}T${WIDTH} ${ground + 2}V${HEIGHT}H0Z" fill="url(#snow)"/>` +
      `<g fill="#cfe0ff">${list(110, i => flake(i, Math.round(hash(i, 1) * WIDTH)))}</g>` +
      `<rect width="${WIDTH}" height="${HEIGHT}" fill="url(#glass)"/>`,
  )
}

export const GLOBE_CARD = cardScene(
  800,
  540,
  DEFS,
  `<g transform="translate(0 60)">${SKY}</g>` +
    list(9, i => pine(830 + i * 74 + Math.round(24 * hash(i, 62)), 822, Math.round(80 + 46 * hash(i, 61)), '#0c1722', '#2b3c58')) +
    `<path d="M800 812Q960 786 1120 806T${WIDTH} 798V${HEIGHT}H800Z" fill="url(#far)"/>` +
    cabin(1150, 822, 1.75) +
    pine(905, 862, 215, '#08101a', '#425879') +
    pine(1338, 872, 250, '#08101a', '#425879') +
    pine(1016, 858, 120, '#08101a', '#425879') +
    `<path d="M800 850Q940 832 1100 850T${WIDTH} 842V${HEIGHT}H800Z" fill="url(#snow)"/><g fill="#dce8ff">` +
    list(70, i => `<circle cx="${Math.round(800 + 640 * hash(i, 81))}" cy="${Math.round(545 + 330 * hash(i, 82))}" r="${(1.4 + 3 * hash(i, 83) ** 2).toFixed(1)}" opacity="${(0.4 + 0.5 * hash(i, 84)).toFixed(2)}"/>`) +
    '</g>',
)
