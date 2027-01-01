// A small spiral galaxy, as the GPU draws it. y points up; lengths are in points.
import {
  PI,
  abs,
  atan,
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
  quot,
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

const ARMS = 6
const STARS = 420
const NOVAS = 4
const PARTS = 16
const NOVA_LIFE = 2.6
// Novas closer together than this would flash, and a scene that flashes is frozen.
const NOVA_GAP = 0.6
const PULSE = 2.4
/** How far the disc leans, and how flat that makes it look. */
const LEAN = 0.38
const FLAT = 0.52
const WIND = 6.4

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
  return vec2(clamp(x, 0.05, 0.95) * size.x, size.y * (0.38 + 0.3 * hash(key, 92)))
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

// 1 at the sides, less in the column where the words are.
const clearOfText = (x: number) => {
  const box = seat.at(vec2(0, 0))
  const left = box.x * size.x
  const right = box.z * size.x
  const inside = smoothstep(left - 150, left + 70, x) * smoothstep(right + 150, right - 70, x)
  return 1 - 0.5 * inside
}

const noise = (x: number, y: number) => {
  const cx = floor(x)
  const cy = floor(y)
  const fx = smoothstep(0, 1, x - cx)
  const fy = smoothstep(0, 1, y - cy)
  return mix(
    mix(hash(cx, cy), hash(cx + 1, cy), fx),
    mix(hash(cx, cy + 1), hash(cx + 1, cy + 1), fx),
    fy,
  )
}

// x: seconds since Claude last finished (0 is none). y: whether it was working.
// z: how far the galaxy has turned. w: how hard it is turning, eased.
const spin: Buffer = buffer({ size: [1, 1], float: 32, filter: 'nearest' }, p => {
  const was = spin.at(p.cell)
  const isWorking = step(0.5, v.busy)
  let age = was.x > 0 && was.x < PULSE ? was.x + dt : 0
  if (was.y > 0.5 && isWorking < 0.5) {
    age = 0.001
  }
  const pace = mix(was.w, v.busy, 1 - exp(-dt * 1.2))
  return vec4(age, isWorking, mod(was.z + dt * mix(0.014, 0.085, pace), 2 * PI), pace)
})

// What bends the stars: the pointer, trailing a little. x, y, and how strongly.
const mass: Buffer = buffer({ size: [1, 1], float: 32, filter: 'nearest' }, p => {
  const was = mass.at(p.cell)
  let to = vec2(was.xy)
  let pull = 0
  for (const one of pointers) {
    if (one.gone <= 0) {
      to = vec2(one.at)
      pull = 1
    }
  }
  const alone = seat.at(vec2(0, 0)).y
  if (alone > 0.02 && pull < 0.5) {
    to = vec2(guide(time))
    pull = alone
  }
  const at = vec2(mix(was.xy, to, was.z < 0.03 ? 1 : 1 - exp(-dt * 8)))
  return vec4(at, mix(was.z, pull, 1 - exp(-dt * 2.5)), 1)
})

// The last four clicks, over the app or not: x, y, age (0 is none), seed.
const novas: Buffer = buffer({ size: [NOVAS, 1], float: 32, filter: 'nearest' }, p => {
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
  const newest = novas.at(vec2(0, 0)).z
  if (newest > 0 && newest < NOVA_GAP) {
    isClicked = 0
  }
  const slot = floor(p.cell.x)
  if (isClicked > 0.5 && slot < 0.5) {
    return vec4(click, 0.001, fract(time * 0.37) * 50)
  }
  const was = novas.at(vec2(max(slot - isClicked, 0), 0))
  const age = was.z > 0 && was.z < NOVA_LIFE ? was.z + dt : 0
  return vec4(was.xy, age, was.w)
})

const core = () => vec2(size.x * 0.83, size.y * 0.66)

// Two arms at first. The other four come one by one as the context window fills.
const armTurn = (k: number) => (k % 2) * PI + floor(k / 2) * (PI / 3)
const armLight = (k: number) => (k < 1.5 ? 1 : smoothstep((k - 2) * 0.24 + 0.03, (k - 2) * 0.24 + 0.2, v.full))

// The ring of light that leaves the core once when Claude finishes.
const pulse = (r: number) => {
  const age = spin.at(vec2(0, 0)).x
  const gap = (r - (age / PULSE) * 1250) / 85
  return age > 0 ? exp(-gap * gap) * (1 - age / PULSE) : 0
}

const space = picture(p => {
  const at = p.point
  const open = clearOfText(at.x)
  // Light near the mass arrives from farther out.
  const heavy = mass.at(vec2(0, 0))
  const gap = vec2(at - heavy.xy)
  const near = exp(-dot(gap, gap) / 26000) * heavy.z
  const from = vec2(at + gap * near * 0.85)

  let color = mix(vec3(0.05, 0.035, 0.11), vec3(0.026, 0.022, 0.066), p.uv.y)
  const square = vec2(floor(from.x / 62), floor(from.y / 62))
  const key = square.x + square.y * 57
  const star = vec2((square.x + 0.15 + 0.7 * hash(key, 21)) * 62, (square.y + 0.15 + 0.7 * hash(key, 22)) * 62)
  const shine = step(0.35, hash(key, 23)) * (0.28 + 0.6 * hash(key, 24) * hash(key, 24))
  color = vec3(color + vec3(0.8, 0.82, 1) * shine * open * smoothstep(1.3 + 1.1 * hash(key, 24), 0.4, length(from - star)))

  // Into the disc's own plane.
  const off = vec2(from - core())
  const x = off.x * cos(LEAN) + off.y * sin(LEAN)
  const y = (off.y * cos(LEAN) - off.x * sin(LEAN)) / FLAT
  const r = length(vec2(x, y)) + 0.01
  const turn = atan(y, x) - spin.at(vec2(0, 0)).z + WIND * sqrt(r / 900)
  let arms = 0
  for (let k = 0; k < ARMS; k++) {
    const wave = 0.5 + 0.5 * cos(turn - armTurn(k))
    arms = max(arms, pow(max(wave, 0.0001), 16) * armLight(k))
  }
  const cloud = 0.45 + 0.8 * noise(from.x * 0.013 + 5, from.y * 0.016) * noise(from.x * 0.031, from.y * 0.034 + 9) * 2
  const fade = exp(-r / 560) * smoothstep(20, 130, r)
  const hue = mix(vec3(0.68, 0.3, 0.78), vec3(0.2, 0.32, 0.88), smoothstep(80, 620, r))
  const dust = (arms * 0.62 * cloud + 0.1) * fade
  color = vec3(color + hue * dust * (1 + 0.8 * near) * open)
  color = vec3(color + (vec3(1, 0.8, 0.62) * exp(-r / 27) * 0.85 + vec3(0.72, 0.42, 0.66) * exp(-r / 95) * 0.38) * mix(0.55, 1, open))
  color = vec3(color + vec3(0.4, 0.3, 0.75) * pulse(r) * 0.42 * open)
  return vec4(color, 1)
})

const glow = (spot: { a: number; b: number }) => {
  const a = vec4(spot.a)
  const r = length(a.xy)
  const light = (smoothstep(0.34, 0.08, r) + pow(max(1 - r, 0), 3) * 0.4) * a.z
  return vec4(vec4(spot.b).rgb * light, clamp(light, 0, 1))
}

const stars = shapes(
  { count: 4, instances: STARS, cover: 0.15, draw: 'strip', blend: 'add' },
  (n, i) => {
    // Six in seven belong to an arm. The rest lie anywhere in the disc.
    const k = i % 7
    const isLoose = k > 5.5
    const r = 34 + 900 * pow(hash(i, 1), 1.25)
    const stray = (hash(i, 2) + hash(i, 3) - 1) * 0.42
    const turn = (isLoose ? hash(i, 2) * 2 * PI : armTurn(k) + stray) + spin.at(vec2(0, 0)).z - WIND * sqrt(r / 900)
    const flat = vec2(cos(turn) * r, sin(turn) * r * FLAT)
    const home = vec2(core() + vec2(flat.x * cos(LEAN) - flat.y * sin(LEAN), flat.x * sin(LEAN) + flat.y * cos(LEAN)))

    // Drawn in and around by the mass.
    const heavy = mass.at(vec2(0, 0))
    const gap = vec2(home - heavy.xy)
    const near = exp(-dot(gap, gap) / 30000) * heavy.z
    const swing = near * 0.9
    const bent = vec2(gap.x * cos(swing) - gap.y * sin(swing), gap.x * sin(swing) + gap.y * cos(swing))
    const at = vec2(heavy.xy + bent * (1 - 0.5 * near))

    const level = isLoose ? 0.6 : armLight(k)
    const twinkle = 0.82 + 0.18 * sin(time * (0.5 + 0.6 * hash(i, 4)) + i)
    const big = hash(i, 5) * hash(i, 5) * hash(i, 5)
    const warm = smoothstep(420, 40, r)
    const c = corner(n)
    return {
      at: onScreen(at + c * (4 + 9 * big + 3 * near)),
      a: vec4(c, level * twinkle * (0.42 + 0.5 * big + 0.55 * near + 0.9 * pulse(r)) * clearOfText(at.x), 0),
      b: vec4(mix(mix(vec3(0.62, 0.72, 1), vec3(0.86, 0.66, 1), hash(i, 6)), vec3(1, 0.84, 0.72), warm), 1),
      hide: level < 0.02,
    }
  },
  glow,
)

// A click: a star that bursts. Part 0 is the flash, part 1 the shell, the rest fly off.
const bursts = shapes(
  { count: 4, instances: NOVAS * PARTS, cover: 1, draw: 'strip', blend: 'add' },
  (n, i) => {
    const nova = novas.at(vec2(quot(i, PARTS), 0))
    const part = i % PARTS
    const age = nova.z
    const t = clamp(age / NOVA_LIFE, 0, 1)
    const c = corner(n)
    if (part < 2) {
      const reach = part < 1 ? 78 : 16 + 175 * sqrt(t)
      const level = part < 1 ? smoothstep(0, 0.14, age) * exp(-age * 2) : smoothstep(0, 0.2, age) * (1 - t) * (1 - t) * 0.75
      return { at: onScreen(nova.xy + c * reach), a: vec4(c, level, part + 1), b: vec4(reach, 0, 0, 0), hide: age <= 0 }
    }
    const key = i + nova.w
    const turn = (part + hash(key, 12)) * ((2 * PI) / (PARTS - 2))
    const far = (60 + 110 * hash(key, 13)) * (1 - exp(-age * 1.8))
    return {
      at: onScreen(nova.xy + vec2(cos(turn), sin(turn)) * far + c * (7 + 6 * hash(key, 14))),
      a: vec4(c, (1 - t) * smoothstep(0, 0.15, age), 0),
      b: vec4(mix(vec3(1, 0.72, 0.86), vec3(0.6, 0.76, 1), hash(key, 15)), 1),
      hide: age <= 0,
    }
  },
  spot => {
    const a = spot.a
    const r = length(a.xy)
    if (a.w < 0.5) {
      return glow(spot)
    }
    if (a.w < 1.5) {
      const rays = exp(-abs(a.x) * 30 - abs(a.y) * 4) + exp(-abs(a.y) * 30 - abs(a.x) * 4)
      const light = (exp(-r * 7) * 0.9 + rays * 0.5) * smoothstep(1, 0.5, r) * a.z
      return vec4(vec3(1, 0.86, 0.94) * light, clamp(light, 0, 1))
    }
    const gap = (r - 0.88) * spot.b.x
    const light = (exp(-gap * gap / 40) + 0.13 * smoothstep(0.1, 0.88, r) * step(r, 0.88)) * a.z
    return vec4(vec3(0.72, 0.5, 1) * light, clamp(light, 0, 1))
  },
)

export default shader({ fps: 30, passes: [seat, spin, mass, novas, space, stars, bursts] })
