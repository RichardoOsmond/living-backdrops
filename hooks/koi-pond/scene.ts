// The pond as a plain SVG, for wherever the shader doesn't play.
import { HEIGHT, WIDTH, cardScene, fullScene, hash, list } from '../svg'

const DEFS =
  '<radialGradient id="water" cx="0.5" cy="0.5" r="0.75"><stop offset="0" stop-color="#08221f"/><stop offset="0.6" stop-color="#061b1a"/><stop offset="1" stop-color="#031010"/></radialGradient>' +
  `<style>
.a{animation:a 23s ease-in-out infinite alternate}
.b{animation:b 29s ease-in-out infinite alternate}
.p{animation:p 17s ease-in-out infinite alternate}
@keyframes a{0%{transform:translate(-26px,6px) rotate(-5deg)}100%{transform:translate(34px,-8px) rotate(6deg)}}
@keyframes b{0%{transform:translate(30px,-6px) rotate(6deg)}100%{transform:translate(-28px,10px) rotate(-5deg)}}
@keyframes p{0%{transform:translate(-4px,3px)}100%{transform:translate(5px,-3px)}}
</style>`

const WATER =
  `<rect width="${WIDTH}" height="${HEIGHT}" fill="url(#water)"/>` +
  '<g fill="none" stroke="#1a5a4e" stroke-width="5" opacity="0.28">' +
  list(7, i => {
    const y = 60 + i * 130

    return `<path d="M-20 ${y}Q160 ${y + 90} 340 ${y + 10}T700 ${y + 30}T1060 ${y - 20}T1460 ${y + 40}"/>`
  }) +
  list(8, i => {
    const x = 70 + i * 190

    return `<path d="M${x} -20Q${x + 80} 170 ${x - 10} 340T${x + 20} 680T${x - 30} 920"/>`
  }) +
  '</g>'

const COATS = [
  ['#d9d2bf', '#d1521b'],
  ['#d1521b', '#d99a35'],
  ['#d9d2bf', '#d1521b'],
  ['#d99a35', '#d9d2bf'],
] as const

/** A koi at (x, y) that faces `turn` degrees around from the right. */
const koi = (x: number, y: number, turn: number, scale: number, kind: number): string => {
  const [coat, patch] = COATS[kind % 4]!
  const ink = kind % 4 === 2 ? '<ellipse cx="-4" cy="4" rx="7" ry="4" fill="#111316"/><ellipse cx="-27" cy="-3" rx="6" ry="3" fill="#111316"/>' : ''

  return (
    `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${scale})"><g class="${kind % 2 ? 'a' : 'b'}">` +
    '<ellipse cx="2" cy="16" rx="50" ry="10" fill="#000" opacity="0.28"/>' +
    '<g fill="#c9a183" opacity="0.5"><path d="M20 -9Q14 -30 -2 -28Q2 -14 10 -8Z"/><path d="M20 9Q14 30 -2 28Q2 14 10 8Z"/></g>' +
    `<path d="M-38 0Q-58 -4 -70 -14Q-64 0 -72 13Q-58 5 -38 0Z" fill="${patch}" opacity="0.75"/>` +
    `<path d="M50 0C44 -14 20 -14 4 -12C-16 -9 -32 -4 -42 0C-32 4 -16 9 4 12C20 14 44 14 50 0Z" fill="${coat}"/>` +
    `<path d="M36 -11C24 -13 14 -12 10 -8C12 0 18 6 30 5C36 2 40 -6 36 -11Z" fill="${patch}"/>` +
    `<path d="M-6 -10C-14 -8 -22 -6 -26 -3C-20 3 -12 4 -4 0Z" fill="${patch}"/>${ink}` +
    '<circle cx="41" cy="-7" r="1.7" fill="#0a0a0a"/><circle cx="41" cy="7" r="1.7" fill="#0a0a0a"/></g></g>'
  )
}

const flower = (scale: number, isOpen: boolean): string =>
  `<g transform="scale(${scale.toFixed(2)})">` +
  list(8, i => `<ellipse cx="17" rx="16" ry="7" transform="rotate(${i * 45})" fill="#b8567c"/>`) +
  list(8, i => `<ellipse cx="11" rx="11" ry="5.5" transform="rotate(${i * 45 + 22})" fill="#dca3b5"/>`) +
  `${isOpen ? '<circle r="6" fill="#d8ab42"/>' : ''}</g>`

/** A lily pad. `bloom` is how far its flower is open, or below 0 for none. */
const pad = (x: number, y: number, r: number, turn: number, bloom: number): string => {
  const mouth = `M${(r * 0.12).toFixed(1)} 0L${(r * 0.97).toFixed(1)} ${(-r * 0.22).toFixed(1)}A${r} ${r} 0 1 0 ${(r * 0.97).toFixed(1)} ${(r * 0.22).toFixed(1)}Z`

  return (
    `<g transform="translate(${x} ${y})"><g class="p"><g transform="rotate(${turn})">` +
    `<path d="${mouth}" transform="translate(8 12)" fill="#000" opacity="0.35"/>` +
    `<path d="${mouth}" fill="#123f20" stroke="#225c2c" stroke-width="2"/><g stroke="#1f5a2c" stroke-width="1.2">` +
    list(9, i => {
      const a = 0.6 + i * 0.63

      return `<path d="M${(Math.cos(a) * r * 0.15).toFixed(1)} ${(Math.sin(a) * r * 0.15).toFixed(1)}L${(Math.cos(a) * r * 0.82).toFixed(1)} ${(Math.sin(a) * r * 0.82).toFixed(1)}"/>`
    }) +
    `</g>${bloom < 0 ? '' : flower((0.35 + 0.65 * bloom) * (r / 66), bloom > 0.3)}</g></g></g>`
  )
}

const KOI =
  '<g opacity="0.95">' +
  koi(190, 330, -35, 1.25, 0) +
  koi(150, 560, 60, 1.1, 1) +
  koi(1260, 300, 200, 1.3, 2) +
  koi(1290, 540, 130, 1.15, 3) +
  koi(1170, 690, 15, 1.2, 0) +
  '</g><g opacity="0.45">' +
  koi(520, 200, 160, 1.1, 1) +
  koi(860, 420, 25, 1.2, 2) +
  koi(600, 640, -20, 1, 3) +
  '</g>'

const PADS: ReadonlyArray<readonly [number, number, number]> = [
  [65, 756, 78],
  [188, 838, 54],
  [1375, 720, 84],
  [1260, 828, 58],
  [50, 153, 62],
  [1390, 126, 72],
  [1282, 45, 48],
  [166, 45, 46],
  [216, 657, 36],
  [1404, 432, 42],
]

const clamp = (x: number): number => Math.min(1, Math.max(0, x))

/** The whole scene, its lotus flowers open as far as `full` (0 to 1) has come. */
export const pondSvg = (full: number): string =>
  fullScene(
    DEFS,
    WATER +
      KOI +
      list(PADS.length, i => {
        const [x, y, r] = PADS[i]!

        return pad(x, y, r, Math.round(hash(i, 31) * 360), i < 8 ? clamp((full - i / 8 + 0.1) * 6) : -1)
      }),
  )

export const POND_CARD = cardScene(
  0,
  0,
  DEFS,
  WATER +
    koi(235, 120, 24, 1.75, 0) +
    koi(380, 245, -28, 1.7, 1) +
    koi(480, 105, 165, 1.45, 2) +
    koi(190, 275, -75, 1.25, 3) +
    pad(50, 60, 74, 20, 1) +
    pad(596, 300, 92, 200, 1) +
    pad(70, 330, 58, 300, 0.5) +
    pad(610, 30, 50, 130, -1),
)
