// What the plain SVG scenes share. They show wherever a shader doesn't play.

export const WIDTH = 1440
export const HEIGHT = 900

export const hash = (i: number, k: number): number => {
  const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453

  return x - Math.floor(x)
}

export const list = (count: number, draw: (i: number) => string): string =>
  Array.from({ length: count }, (_, i) => draw(i)).join('')

/** A scene that fills the window, whatever its shape. */
export const fullScene = (defs: string, art: string): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${HEIGHT}" preserveAspectRatio="xMidYMid slice"><defs>${defs}</defs>${art}</svg>`

/** A gallery picture: the 640 by 360 corner of `art` that starts at (x, y). */
export const cardScene = (x: number, y: number, defs: string, art: string): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360" viewBox="${x} ${y} 640 360"><defs>${defs}</defs>${art}</svg>`
