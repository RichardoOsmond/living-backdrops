// The lanterns as a plain SVG, for wherever the shader doesn't play.
import { HEIGHT, WIDTH, cardScene, fullScene, hash, list } from '../svg'

const SHORE = 720

const DEFS =
  '<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0f081b"/><stop offset="0.8" stop-color="#3a182b"/></linearGradient>' +
  '<linearGradient id="lake" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1c0b16"/><stop offset="1" stop-color="#0e0712"/></linearGradient>' +
  '<radialGradient id="halo"><stop offset="0" stop-color="#ff8a35" stop-opacity="0.42"/><stop offset="0.4" stop-color="#ff7a2c" stop-opacity="0.13"/><stop offset="1" stop-color="#ff7a2c" stop-opacity="0"/></radialGradient>' +
  '<radialGradient id="paper" gradientUnits="userSpaceOnUse" cx="0" cy="17" r="42"><stop offset="0" stop-color="#ffe2a0"/><stop offset="0.3" stop-color="#ff9a42"/><stop offset="0.65" stop-color="#cf4a20"/><stop offset="1" stop-color="#80231b"/></radialGradient>' +
  '<radialGradient id="gleam"><stop offset="0" stop-color="#ff7d32" stop-opacity="0.5"/><stop offset="1" stop-color="#ff7d32" stop-opacity="0"/></radialGradient>' +
  `<style>
.a{animation:a 26s ease-in-out infinite alternate}
.b{animation:b 33s ease-in-out infinite alternate}
.g{animation:g 7s ease-in-out infinite alternate}
@keyframes a{0%{transform:translate(-9px,26px)}100%{transform:translate(12px,-30px)}}
@keyframes b{0%{transform:translate(11px,20px)}100%{transform:translate(-10px,-34px)}}
@keyframes g{0%{opacity:.55}100%{opacity:1}}
</style>`

const lantern = (x: number, y: number, scale: number, turn: number, i: number): string =>
  `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${scale.toFixed(2)})"><g class="${i % 2 ? 'a' : 'b'}" style="animation-delay:${-(i * 5) % 31}s">` +
  '<circle cy="4" r="68" fill="url(#halo)"/>' +
  '<path d="M-11 24C-13 8 -19 2 -19 -8C-19 -19 -10 -25 0 -25C10 -25 19 -19 19 -8C19 2 13 8 11 24Z" fill="url(#paper)"/>' +
  '<g fill="none" stroke="#6b1c14" stroke-width="1" opacity="0.4"><path d="M-4 24C-5 6 -7 0 -7 -9C-7 -18 -4 -23 0 -25"/><path d="M4 24C5 6 7 0 7 -9C7 -18 4 -23 0 -25"/></g></g></g>'

const gleam = (x: number, y: number, wide: number): string =>
  `<g class="g" style="animation-delay:${-(x % 7)}s">` +
  list(4, k => `<ellipse cx="${x + (k % 2 ? 4 : -4)}" cy="${y + k * 9}" rx="${wide - k * 2}" ry="2.6" fill="url(#gleam)"/>`) +
  '</g>'

const SKY =
  `<rect width="${WIDTH}" height="${HEIGHT}" fill="url(#sky)"/><g fill="#ffdfe6">` +
  list(40, i => `<circle cx="${Math.round(hash(i, 21) * WIDTH)}" cy="${Math.round(hash(i, 22) * 430)}" r="1.4" opacity="${(0.25 + 0.4 * hash(i, 23)).toFixed(2)}"/>`) +
  '</g>'

const LAKE =
  `<path d="M0 ${SHORE}V660Q190 610 400 668T820 690T1160 690T${WIDTH} 655V${SHORE}Z" fill="#1c0d1b"/>` +
  `<path d="M0 ${SHORE}V706Q240 690 480 708T960 704T${WIDTH} 700V${SHORE}Z" fill="#0e0710"/><g fill="#ff9a48" opacity="0.6">` +
  list(52, i => `<circle cx="${Math.round((i + hash(i, 31)) * (WIDTH / 52))}" cy="${Math.round(SHORE - 5 - 6 * hash(i, 32))}" r="${hash(i, 33) > 0.4 ? 1.6 : 0}"/>`) +
  `</g><rect y="${SHORE}" width="${WIDTH}" height="${HEIGHT - SHORE}" fill="url(#lake)"/><g stroke="#4a2030" stroke-width="1.6" opacity="0.5">` +
  list(26, i => {
    const x = Math.round(hash(i, 41) * WIDTH)
    const y = Math.round(SHORE + 10 + hash(i, 42) * 165)

    return `<path d="M${x} ${y}h${Math.round(50 + 130 * hash(i, 43))}"/>`
  }) +
  '</g>'

/** The whole scene, with more lanterns in the sky as `full` goes from 0 to 1. */
export const lanternSvg = (full: number): string => {
  const count = Math.round(8 + 22 * full)
  const x = (i: number) => Math.round((0.03 + 0.94 * hash(i, 1)) * WIDTH)
  const y = (i: number) => Math.round(60 + 560 * hash(i, 2))

  return fullScene(
    DEFS,
    SKY +
      LAKE +
      list(count, i => gleam(x(i), Math.round(SHORE + 14 + (SHORE - y(i)) * 0.2), 24)) +
      list(count, i => {
        // Fainter down the middle, where the words are.
        const isText = Math.abs(x(i) - WIDTH / 2) < 380

        return `<g opacity="${isText ? 0.5 : 0.95}">${lantern(x(i), y(i), 0.5 + 0.7 * hash(i, 4) ** 2, Math.round(10 * hash(i, 5) - 5), i)}</g>`
      }),
  )
}

export const LANTERN_CARD = cardScene(
  0,
  540,
  DEFS,
  `<g transform="translate(0 330) scale(0.75)">${SKY}</g><g transform="translate(-60 130)">${LAKE}</g>` +
    gleam(150, 866, 42) +
    gleam(330, 872, 30) +
    gleam(505, 862, 46) +
    lantern(330, 625, 1.05, 4, 2) +
    lantern(232, 720, 0.75, -4, 3) +
    lantern(425, 735, 0.7, 3, 4) +
    lantern(590, 610, 0.85, -3, 5) +
    lantern(45, 610, 0.8, 4, 6) +
    lantern(145, 660, 1.9, -5, 0) +
    lantern(500, 690, 2.1, 5, 1),
)
