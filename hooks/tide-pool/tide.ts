// A pool at night, seen from the side, as the GPU draws it. y points up; lengths are in points.
import {
  PI,
  abs,
  buffer,
  clamp,
  composer,
  cos,
  dot,
  dt,
  exp,
  floor,
  fract,
  length,
  max,
  mix,
  mod,
  picture,
  pointers,
  pow,
  shader,
  shapes,
  sin,
  size,
  smoothstep,
  sqrt,
  step,
  time,
  values,
  vec2,
  vec3,
  vec4,
} from 'claude-code/shader'
import type { Buffer } from 'claude-code/shader'

const RINGS = 4
const RING_LIFE = 1
// Rings closer together than this would flash, and a scene that flashes is frozen.
const RING_GAP = 0.45
const JELLIES = 5
const SWEEP = 2.1

// busy: Claude is working. full: how full the context window is.
const v = values({ busy: [0, 1], full: [0, 1] })

const hash = (i: number, k: number) => fract(sin(i * 12.9898 + k * 78.233) * 43758.5453)

// The app keeps the pointer and the prompt box (all zeros then) to itself while a
// question waits for the person. The scene plays by itself until it has them again.
// x, z: the prompt box's ends, eased and remembered. y: how far the scene is on its
// own, 0 to 1. w: seconds to the next thing it does alone, 0 on that frame only.
const SOLO_EVERY = 9
const seat: Buffer = buffer({ size: [1, 1], float: 32, filter: 'nearest' }, p => {
  const was = seat.at(p.cell)
  const isKnown = composer.z - composer.x > 0.1
  if (was.z <= 0) {
    return isKnown ? vec4(composer.x, 0, composer.z, 2) : vec4(0.32, 0, 0.84, 2)
  }
  if (isKnown) {
    const ease = 1 - exp(-dt * 3)
    return vec4(mix(was.x, composer.x, ease), mix(was.y, 0, ease), mix(was.z, composer.z, ease), 2)
  }
  const wait = was.w <= 0 ? SOLO_EVERY : max(was.w - dt, 0)
  return vec4(was.x, mix(was.y, 1, 1 - exp(-dt * 0.8)), was.z, wait)
})

// Where it clicks for itself: one side of the words or the other.
const soloSpot = () => {
  const box = seat.at(vec2(0, 0))
  const key = floor(time)
  const x = hash(key, 91) > 0.5 ? box.x - 0.05 : box.z + 0.05
  return vec2(clamp(x, 0.05, 0.95) * size.x, size.y * (0.34 + 0.2 * hash(key, 92)))
}

// What stands for the pointer then: slow loops, now on one side of the words, now on the other.
const guide = (at: number) => {
  const box = seat.at(vec2(0, 0))
  const x = (box.x + box.z) * 0.5 + ((box.z - box.x) * 0.5 + 0.05) * clamp(cos(at * 0.14) * 1.6, -1, 1)
  return vec2(
    clamp(x, 0.07, 0.93) * size.x + 78 * cos(at * 0.95),
    size.y * (0.46 + 0.09 * sin(at * 0.31)) + 72 * sin(at * 1.3),
  )
}
const onScreen = (at: number) => vec2((at / size) * 2 - 1)
const corner = (n: number) => vec2((n % 2) * 2 - 1, floor(n / 2) * 2 - 1)

// 1 in open water, less in the column where the words are.
const clearOfText = (x: number) => {
  const box = seat.at(vec2(0, 0))
  const left = box.x * size.x
  const right = box.z * size.x
  const inside = smoothstep(left - 160, left + 90, x) * smoothstep(right + 160, right - 90, x)
  return 1 - 0.45 * inside
}

// x: seconds since Claude last finished (0 is none). y: whether it was working.
// z: the swell's turn, faster while it works.
const mood: Buffer = buffer({ size: [1, 1], float: 32, filter: 'nearest' }, p => {
  const was = mood.at(p.cell)
  const isWorking = step(0.5, v.busy)
  let age = was.x > 0 && was.x < SWEEP ? was.x + dt : 0
  if (was.y > 0.5 && isWorking < 0.5) {
    age = 0.001
  }
  return vec4(age, isWorking, mod(was.z + dt * mix(0.45, 1.7, v.busy), 2 * PI), 1)
})

// The last four clicks, over the app or not: x, y, age (0 is none), and 1 for
// a ring or 0 for a click too soon after the last one, which only stirs the light.
const rings: Buffer = buffer({ size: [RINGS, 1], float: 32, filter: 'nearest' }, p => {
  let click = vec2(0)
  let isClicked = 0
  for (const one of pointers) {
    if (one.down > 0.5 && one.age <= 0) {
      click = vec2(one.at)
      isClicked = 1
    }
  }
  if (seat.at(vec2(0, 0)).w <= 0) {
    click = vec2(soloSpot())
    isClicked = 1
  }
  const slot = floor(p.cell.x)
  if (isClicked > 0.5 && slot < 0.5) {
    let isSoon = 0
    for (let k = 0; k < RINGS; k++) {
      const last = rings.at(vec2(k, 0))
      if (last.w > 0.5 && last.z > 0 && last.z < RING_GAP) {
        isSoon = 1
      }
    }
    return vec4(click, 0.001, 1 - isSoon)
  }
  const was = rings.at(vec2(max(slot - isClicked, 0), 0))
  return vec4(was.xy, was.z > 0 && was.z < RING_LIFE ? was.z + dt : 0, was.w)
})

const toStroke = (at: number, from: number, to: number) => {
  const along = vec2(to - from)
  const gap = vec2(at - from)
  const t = clamp(dot(gap, along) / max(dot(along, along), 0.01), 0, 1)
  return length(gap - along * t)
}

// The light stirred into the water. It rises and wavers a little as it fades.
const stirred: Buffer = buffer({ scale: 0.25, float: 16 }, p => {
  const sway = vec2(sin(p.point.y * 0.02 + time * 0.6), 0.9) * dt * 9
  let light = stirred.sample(p.uv - sway / size).x * exp(-dt * 0.75) - dt * 0.006
  for (const one of pointers) {
    if (one.gone <= 0 && one.age > 0) {
      const moved = smoothstep(0.3, 7, length(one.at - one.was))
      const near = exp(-pow(toStroke(p.point, one.was, one.at) / 27, 2))
      light = max(light, near * (0.3 + 0.7 * moved))
    }
  }
  for (let k = 0; k < RINGS; k++) {
    const ring = rings.at(vec2(k, 0))
    if (ring.z > 0) {
      const reach = 230 * sqrt(ring.z)
      light = max(light, smoothstep(reach, reach * 0.3, length(p.point - ring.xy)) * 0.5 * (1 - ring.z))
    }
  }
  const alone = seat.at(vec2(0, 0)).y
  const swimmer = toStroke(p.point, guide(time - dt), guide(time)) / 30
  light = max(light, exp(-swimmer * swimmer) * alone)
  return vec4(clamp(light, 0, 1), 0, 0, 1)
})

// The bright wave that crosses once when Claude finishes.
const sweep = (x: number) => {
  const age = mood.at(vec2(0, 0)).x
  const gap = (x - (age / SWEEP) * (size.x + 900) + 300) / 95
  return age > 0 ? exp(-gap * gap) : 0
}

const surface = (x: number) => {
  const swell = mood.at(vec2(0, 0)).z
  return size.y * (0.64 + 0.27 * v.full) + 30 * sweep(x) + 9 * sin(x * 0.006 + swell) + 4 * sin(x * 0.017 - swell * 2)
}

// A speck of plankton, one at most in each square.
const plankton = (at: number, wide: number, seed: number) => {
  const point = vec2(at)
  const cell = vec2(floor(point.x / wide), floor(point.y / wide))
  const key = cell.x + cell.y * 57
  const drift = time * (0.1 + 0.12 * hash(key, seed + 4)) + hash(key, seed + 5) * 6.28
  const spot = vec2(
    (cell.x + 0.2 + 0.6 * hash(key, seed) + 0.1 * sin(drift)) * wide,
    (cell.y + 0.2 + 0.6 * hash(key, seed + 1) + 0.1 * cos(drift * 1.3)) * wide,
  )
  const r = length(point - spot) / (1.3 + 1.5 * hash(key, seed + 2))
  const shine = 0.55 + 0.45 * sin(time * 0.5 + key)
  return vec2(smoothstep(1.3, 0.3, r) * step(0.3, hash(key, seed + 3)), shine)
}

// 0 in the middle, 1 out past the prompt box. The app's own panels can cover the
// window's edges, so what there is to see is placed by the prompt box instead.
const bank = (x: number) => {
  const box = seat.at(vec2(0, 0))
  const u = x / size.x
  return max(
    smoothstep(box.x + 0.09, box.x - 0.17, u),
    smoothstep(box.z - 0.09, box.z + 0.17, u),
  )
}

const rock = (x: number) => {
  return (
    24 +
    size.y * 0.2 * pow(bank(x), 1.5) +
    9 * sin(x * 0.021) +
    6 * sin(x * 0.047 + 2) +
    3 * sin(x * 0.11)
  )
}

const weed = (x: number, y: number, wide: number, tall: number, seed: number) => {
  const side = smoothstep(0.02, 0.7, bank(x))
  const near = floor(x / wide)
  const swell = mood.at(vec2(0, 0)).z
  let cover = 0
  let tip = 0
  for (let k = -2; k <= 2; k++) {
    const cell = near + k
    const h = rock(x) + tall * (0.3 + 0.7 * hash(cell, seed)) * side
    const t = clamp(y / max(h, 1), 0, 1)
    const sway = (sin(swell + cell * 0.7 + t * 3) * 13 + (hash(cell, seed + 1) - 0.5) * 24) * t * t
    const middle = (cell + 0.5) * wide + sway
    const half = wide * 0.3 * sqrt(max(1 - t, 0)) + 0.1
    const blade = smoothstep(half + 1, half - 0.6, abs(x - middle)) * step(y, h)
    cover = max(cover, blade)
    tip = max(tip, blade * smoothstep(0.55, 1, t))
  }
  return vec2(cover, tip)
}

const pool = picture(p => {
  const at = p.point
  const top = surface(at.x)
  const deep = clamp((top - at.y) / size.y, 0, 1)
  const inWater = smoothstep(-1, 1, top - at.y)
  const open = clearOfText(at.x)

  // The sky, with a few stars.
  const square = vec2(floor(at.x / 120), floor(at.y / 120))
  const key = square.x + square.y * 37
  const star = vec2((square.x + 0.15 + 0.7 * hash(key, 21)) * 120, (square.y + 0.15 + 0.7 * hash(key, 22)) * 120)
  const shine = step(0.5, hash(key, 23)) * smoothstep(2, 0.5, length(at - star)) * 0.6
  const sky = vec3(mix(vec3(0.1, 0.075, 0.2), vec3(0.03, 0.03, 0.085), p.uv.y) + vec3(0.8, 0.85, 1) * shine * open)

  // The water, and what lights it.
  const light = stirred.sample(p.uv).x
  const wave = sweep(at.x + 0.3 * (top - at.y) + 16 * sin(at.y * 0.018)) * (0.35 + 0.65 * exp(-deep * 2.2))
  let ring = 0
  for (let k = 0; k < RINGS; k++) {
    const one = rings.at(vec2(k, 0))
    if (one.z > 0 && one.w > 0.5) {
      const gap = length(at - one.xy) - 230 * sqrt(one.z)
      ring = max(ring, exp(-(gap * gap) / 60) * (1 - one.z))
    }
  }
  let water = mix(vec3(0.03, 0.18, 0.235), vec3(0.022, 0.085, 0.165), smoothstep(0, 0.8, deep))
  const shafts = 0.5 + 0.5 * sin(at.x * 0.009 + at.y * 0.005 + time * 0.07) * sin(at.x * 0.021 + at.y * 0.008 - time * 0.05)
  water = vec3(water + vec3(0.012, 0.05, 0.06) * shafts * exp(-deep * 5))
  water = vec3(water + vec3(0.05, 0.42, 0.44) * light * (0.35 + 0.65 * light) * open + vec3(0.1, 0.5, 0.5) * ring * open + vec3(0.02, 0.17, 0.19) * wave)

  const near = plankton(at, 41, 51)
  const far = plankton(at, 23, 61)
  const lit = light * 1.3 + wave * 0.9
  const nearGlow = near.x * (0.55 * near.y + lit)
  const farGlow = far.x * (0.28 * far.y + lit * 0.75)
  water = vec3(water + (vec3(0.42, 0.98, 0.86) * nearGlow + vec3(0.3, 0.62, 1) * farGlow) * open)

  let color = mix(sky, water, inWater)
  const crest = exp(-abs(at.y - top) * 0.32)
  color = vec3(color + vec3(0.14, 0.5, 0.52) * crest * (0.45 + 0.6 * wave) * (0.5 + 0.5 * open))

  // Weed, then the rocks it grows behind, each caught by the light nearby.
  if (at.y < size.y * 0.5) {
    const back = weed(at.x, at.y, 25, 180, 71)
    const front = weed(at.x, at.y, 33, 120, 81)
    color = vec3(mix(color, vec3(0.03, 0.17, 0.155) + vec3(0.07, 0.42, 0.34) * (back.y * 0.6 + light * 0.6), back.x))
    color = vec3(mix(color, vec3(0.09, 0.09, 0.19) + vec3(0.42, 0.2, 0.55) * (front.y * 0.8 + light * 0.5), front.x))
    const ridge = rock(at.x)
    const rim = exp(-max(ridge - at.y, 0) * 0.11)
    const stone = vec3(vec3(0.03, 0.06, 0.09) + vec3(0.08, 0.22, 0.25) * rim * (0.5 + light * 2 + wave))
    color = vec3(mix(color, stone, smoothstep(1, -1, at.y - ridge)))
  }
  return vec4(color, 1)
})

const jellyAt = (i: number) => {
  const side = i % 2
  // Beside the prompt box's ends, and never off the window.
  const box = seat.at(vec2(0, 0))
  const u = clamp(mix(box.x - 0.1 + 0.15 * hash(i, 1), box.z + 0.1 - 0.15 * hash(i, 1), side), 0.04, 0.96)
  const pace = 0.07 + 0.05 * hash(i, 3)
  return vec2(
    size.x * (u + 0.025 * sin(time * pace + i * 2)),
    size.y * (0.3 + 0.27 * hash(i + 0.5, 2) + 0.045 * sin(time * pace * 1.7 + i)),
  )
}

const jellies = shapes(
  { count: 4, instances: JELLIES, cover: 0.12, draw: 'strip', blend: 'add' },
  (n, i) => {
    const at = jellyAt(i)
    const c = corner(n)
    const tilt = 0.22 * sin(time * 0.13 + i * 1.9)
    const spin = vec2(c.x * cos(tilt) - c.y * sin(tilt), c.x * sin(tilt) + c.y * cos(tilt))
    // A light stirred close by wakes them.
    const wake = stirred.sample(at / size).x + sweep(at.x)
    return { at: onScreen(at + spin * (40 + 24 * hash(i, 4))), a: vec4(c, i, (0.72 + 0.4 * clamp(wake, 0, 1)) * mix(0.7, 1, clearOfText(at.x))) }
  },
  spot => {
    const a = spot.a
    const i = floor(a.z + 0.5)
    const beat = sin(time * 1.5 + i * 2.1)
    const wide = 0.5 + 0.05 * beat
    const dome = vec2(a.x / wide, (a.y - 0.28) / (0.52 - 0.05 * beat))
    const r = length(dome)
    const isBell = smoothstep(-0.04, 0.02, a.y - 0.28 + 0.05 * cos(a.x * 24))
    const bell = smoothstep(1, 0.93, r) * isBell * (0.34 + 0.7 * pow(clamp(r, 0, 1), 3))
    const heart = exp(-length(vec2(a.x * 1.6, a.y - 0.44)) * 9) * 0.5

    const down = clamp(0.3 - a.y, 0, 1.3)
    let arms = 0
    for (let k = -2; k <= 2; k++) {
      const x = k * 0.17 * (1 - 0.25 * down) + 0.06 * sin(down * 7 - time * 1.4 + k * 1.3 + i) * down
      arms = max(arms, smoothstep(0.035, 0.005, abs(a.x - x)))
    }
    arms = arms * step(a.y, 0.3) * smoothstep(1.15 - 0.3 * hash(i, 6), 0.1, down) * 0.5
    const hue = mix(vec3(0.62, 0.42, 1), vec3(0.3, 0.85, 1), hash(i, 7))
    const light = clamp((bell + heart + arms) * a.w, 0, 1)
    return vec4(hue * light, light)
  },
)

export default shader({ fps: 30, passes: [seat, mood, rings, stirred, pool, jellies] })
