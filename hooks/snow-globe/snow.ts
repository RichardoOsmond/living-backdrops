// Snowfall over pines, inside a glass globe, as the GPU draws it. y points up; lengths are in points.
import {
  PI,
  abs,
  buffer,
  clamp,
  composer,
  cos,
  dt,
  exp,
  floor,
  fract,
  length,
  max,
  min,
  mix,
  picture,
  pointers,
  pow,
  quot,
  shader,
  shapes,
  sin,
  size,
  smoothstep,
  step,
  time,
  values,
  vec2,
  vec3,
  vec4,
} from 'claude-code/shader'
import type { Buffer } from 'claude-code/shader'

const FLAKES = 360
const PUFFS = 4
const PUFF_FLAKES = 40
const PUFF_LIFE = 2.6
// Puffs closer together than this would flash, and a scene that flashes is frozen.
const PUFF_GAP = 0.4
const SPARKLES = 46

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

// Seconds since Claude last finished (0 is none), and whether it was working.
const finish: Buffer = buffer({ size: [1, 1], float: 32, filter: 'nearest' }, p => {
  const was = finish.at(p.cell)
  const isWorking = step(0.5, v.busy)
  let age = was.x > 0 && was.x < 3 ? was.x + dt : 0
  if (was.y > 0.5 && isWorking < 0.5) {
    age = 0.001
  }
  return vec4(age, isWorking, 0, 1)
})

// The last four clicks, over the app or not: x, y, age (0 is none), seed.
const puffs: Buffer = buffer({ size: [PUFFS, 1], float: 32, filter: 'nearest' }, p => {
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
  const newest = puffs.at(vec2(0, 0)).z
  if (newest > 0 && newest < PUFF_GAP) {
    isClicked = 0
  }
  const slot = floor(p.cell.x)
  if (isClicked > 0.5 && slot < 0.5) {
    return vec4(click, 0.001, fract(time * 0.37) * 50)
  }
  const was = puffs.at(vec2(max(slot - isClicked, 0), 0))
  const age = was.z > 0 && was.z < PUFF_LIFE ? was.z + dt : 0
  return vec4(was.xy, age, was.w)
})

// The snow on the ground, which piles up as the context window fills.
const drift = (x: number) => size.y * (0.05 + 0.16 * v.full) + 13 * sin(x * 0.0043 + 0.6) + 6 * sin(x * 0.0113)

// The slope behind it, which the drifts catch up with.
const slope = (x: number) => size.y * (0.115 + 0.11 * v.full) + 17 * sin(x * 0.0031 + 2.4) + 6 * sin(x * 0.009 + 1)

// Every flake: where it is, and its speed.
const flakes: Buffer = buffer({ size: [FLAKES, 1], float: 32, filter: 'nearest' }, p => {
  const i = floor(p.cell.x)
  const was = flakes.at(p.cell)
  const fall = 17 + 34 * hash(i, 3)
  // Nearly twice as many while Claude works.
  const isWanted = i < mix(190, FLAKES, v.busy)
  if (was.x === 0 && was.y === 0) {
    return vec4(hash(i, 1) * size.x + 1, isWanted ? hash(i, 2) * size.y : -300, 0, -fall)
  }
  if (was.y < drift(was.x) - 6) {
    const seed = fract(time * 0.617 + i * 0.37) * 40
    const x = (hash(seed, 1) * 1.1 - 0.05) * size.x
    return vec4(x, isWanted ? size.y + 8 + 120 * hash(seed, 2) : -300, 0, -fall)
  }
  const tick = min(dt, 0.05)
  const at = vec2(was.xy)
  let aim = vec2(
    11 * sin(time * 0.13 + at.y * 0.004) + 9 * sin(time * (0.5 + 0.4 * hash(i, 4)) + i),
    -fall * (1 + 1.5 * v.busy),
  )
  for (const one of pointers) {
    const gap = vec2(at - one.at)
    const far = length(gap)
    const near = one.gone > 0 ? 0 : smoothstep(170, 30, far)
    aim = vec2(aim + (gap / max(far, 1)) * near * 260)
  }
  const solo = vec2(at - guide(time))
  const apart = length(solo)
  aim = vec2(aim + (solo / max(apart, 1)) * smoothstep(170, 30, apart) * 220 * seat.at(vec2(0, 0)).y)
  for (let k = 0; k < PUFFS; k++) {
    const puff = puffs.at(vec2(k, 0))
    if (puff.z > 0) {
      const gap = vec2(at - puff.xy)
      const far = length(gap)
      const pull = smoothstep(270, 50, far) * (1 - puff.z / PUFF_LIFE)
      aim = vec2(aim + (vec2(-gap.y, gap.x) / max(far, 1)) * pull * 260 + vec2(0, 90 * pull))
    }
  }
  const speed = vec2(mix(was.zw, aim, 1 - exp(-tick * 2.4)))
  return vec4(at + speed * tick, speed)
})

// A row of pines: how much one covers here, and how snowy it is.
const pines = (x: number, y: number, wide: number, tall: number, seed: number, root: number) => {
  const near = floor(x / wide)
  let cover = 0
  let snow = 0
  for (let k = -1; k <= 1; k++) {
    const cell = near + k
    const h = tall * (0.55 + 0.45 * hash(cell, seed)) * step(0.22, hash(cell, seed + 2))
    const t = (y - root) / max(h, 1)
    if (t > -0.3 && t < 1) {
      const middle = (cell + 0.5 + (hash(cell, seed + 1) - 0.5) * 0.6) * wide
      // Five tiers of branches, each widest at its foot, on a short trunk.
      const tier = fract(max(t - 0.07, 0) * 5.2)
      const half = t < 0.07 ? h * 0.022 : h * 0.27 * (1.03 - t) * (1 - 0.48 * tier)
      const gap = abs(x - middle)
      const here = smoothstep(half + 0.7, half - 0.7, gap)
      const isLaden = smoothstep(0.5, 0.95, gap / max(half, 0.5) + 0.35 * (1 - tier)) * step(0.07, t)
      snow = mix(snow, isLaden, here)
      cover = max(cover, here)
    }
  }
  return vec2(cover, snow)
}

const box = (at: number, middle: number, half: number) => {
  const gap = vec2(abs(at - middle) - half)
  return smoothstep(0.8, -0.8, max(gap.x, gap.y))
}

const globe = picture(p => {
  const at = p.point
  const open = clearOfText(at.x)
  let color = mix(vec3(0.125, 0.185, 0.3), vec3(0.03, 0.05, 0.115), smoothstep(0.1, 0.9, p.uv.y))

  // Far mountains, their tops pale.
  const peak = size.y * 0.3 + 62 * abs(sin(at.x * 0.0052 + 0.7)) + 24 * abs(sin(at.x * 0.0137)) - 26
  const rock = mix(vec3(0.075, 0.115, 0.2), vec3(0.15, 0.205, 0.31), smoothstep(peak - 46, peak - 4, at.y + 9 * sin(at.x * 0.09)))
  color = vec3(mix(color, rock, smoothstep(1, -1, at.y - peak)))

  const hill = slope(at.x)
  if (at.y < hill + 150) {
    const back = pines(at.x, at.y, 47, 112, 61, hill - 6)
    color = vec3(mix(color, mix(vec3(0.045, 0.09, 0.13), vec3(0.2, 0.28, 0.4), back.y * 0.75), back.x))

    // A cabin on the slope, with somebody home.
    const home = vec2(size.x * 0.9, slope(size.x * 0.9) + 14)
    const off = vec2(at - home)
    const roof = 46 - abs(off.x) * 0.72
    const isRoof = smoothstep(0.8, -0.8, abs(off.x) - 42) * smoothstep(0.8, -0.8, off.y - roof) * step(15, off.y)
    color = vec3(mix(color, vec3(0.085, 0.06, 0.07), box(at, home, vec2(33, 20))))
    color = vec3(mix(color, vec3(0.085, 0.06, 0.07), isRoof))
    color = vec3(mix(color, vec3(0.3, 0.38, 0.52), isRoof * smoothstep(roof - 10, roof - 8, off.y)))
    color = vec3(mix(color, vec3(1, 0.66, 0.28) * 0.85, box(at, home + vec2(-13, 1), vec2(7, 7))))
    color = vec3(mix(color, vec3(1, 0.66, 0.28) * 0.85, box(at, home + vec2(13, 1), vec2(7, 7))))
    color = vec3(color + vec3(0.5, 0.27, 0.1) * 0.34 * exp(-length(off) * 0.022))
    const shade = smoothstep(hill - 70, hill, at.y)
    color = vec3(mix(color, mix(vec3(0.11, 0.155, 0.245), vec3(0.185, 0.25, 0.37), shade), smoothstep(1, -1, at.y - hill)))
  }

  const ground = drift(at.x)
  if (at.y < ground + 200) {
    const front = pines(at.x, at.y, 176, 188, 71, ground - 12)
    color = vec3(mix(color, mix(vec3(0.03, 0.062, 0.09), vec3(0.27, 0.36, 0.5), front.y * 0.8), front.x))
    const lit = smoothstep(ground - 60, ground, at.y)
    color = vec3(mix(color, mix(vec3(0.15, 0.205, 0.32), vec3(0.3, 0.385, 0.53), lit), smoothstep(1, -1, at.y - ground)))
  }

  // The glass: a faint rim, darker beyond it, and one long highlight.
  const round = vec2((p.uv.x - 0.5) / 0.57, (p.uv.y - 0.5) / 0.64)
  const r = length(round)
  const rim = exp(-pow((r - 1) * 48, 2))
  const shine = exp(-pow((r - 0.95) * 80, 2)) * smoothstep(0.35, 0.95, (round.y - round.x) * 0.72)
  color = vec3(color * (1 - 0.4 * smoothstep(0.99, 1.06, r)) * mix(0.35, 1, open))
  return vec4(color + vec3(0.5, 0.66, 0.9) * (0.085 * rim + 0.13 * shine), 1)
})

const soft = (spot: { a: number }) => {
  const a = vec4(spot.a)
  const r = length(a.xy)
  const light = smoothstep(1, mix(0.1, 0.55, a.w), r) * a.z
  return vec4(vec3(0.78, 0.87, 1) * light, light)
}

const falling = shapes(
  { count: 4, instances: FLAKES, cover: 0.05, draw: 'strip' },
  (n, i) => {
    const now = flakes.at(vec2(i, 0))
    const near = hash(i, 3)
    const c = corner(n)
    return {
      at: onScreen(now.xy + c * (2 + 3.6 * near * near)),
      a: vec4(c, (0.34 + 0.5 * near) * clearOfText(now.x), near),
      hide: now.y < 0,
    }
  },
  soft,
)

const swirls = shapes(
  { count: 4, instances: PUFFS * PUFF_FLAKES, cover: 0.05, draw: 'strip' },
  (n, i) => {
    const from = puffs.at(vec2(quot(i, PUFF_FLAKES), 0))
    const key = i + from.w
    const age = from.z
    const far = (14 + 145 * hash(key, 13)) * (1 - exp(-age * 1.5))
    const turn = hash(key, 12) * 2 * PI + 5.5 * (1 - exp(-age * 0.9))
    const at = vec2(from.x + cos(turn) * far, from.y + sin(turn) * far * 0.75 + 62 * age - 27 * age * age)
    const fade = smoothstep(PUFF_LIFE, PUFF_LIFE * 0.45, age) * smoothstep(0, 0.15, age)
    const c = corner(n)
    return {
      at: onScreen(at + c * (2.2 + 3 * hash(key, 14))),
      a: vec4(c, fade * 0.85, 0.5),
      hide: age <= 0,
    }
  },
  soft,
)

// When Claude finishes, the settled snow glints, each spot once.
const sparkles = shapes(
  { count: 4, instances: SPARKLES, cover: 0.1, draw: 'strip', blend: 'add' },
  (n, i) => {
    const age = finish.at(vec2(0, 0)).x
    const t = clamp((age - 1.3 * hash(i, 53)) / 1.1, 0, 1)
    const x = ((i + hash(i, 51)) / SPARKLES) * size.x
    const ground = drift(x)
    const at = vec2(x, hash(i, 54) > 0.45 ? ground * (0.35 + 0.62 * hash(i, 52)) : ground + 130 * hash(i, 52))
    const c = corner(n)
    return {
      at: onScreen(at + c * (13 + 15 * hash(i, 55))),
      a: vec4(c, sin(t * PI) * mix(0.6, 1, clearOfText(x)), 0),
      hide: age <= 0 || t <= 0 || t >= 1,
    }
  },
  spot => {
    const a = spot.a
    const x = abs(a.x)
    const y = abs(a.y)
    const cross = exp(-x * 26 - y * 3.5) + exp(-y * 26 - x * 3.5)
    const light = (cross + 0.5 * exp(-length(a.xy) * 9)) * smoothstep(1, 0.6, max(x, y)) * a.z
    return vec4(vec3(0.8, 0.92, 1) * light, light)
  },
)

export default shader({ fps: 30, passes: [seat, finish, puffs, flakes, globe, falling, swirls, sparkles] })
