// The pond from above, as the GPU draws it. y points up; lengths are in points.
import {
  PI,
  abs,
  atan,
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
  table,
  time,
  values,
  vec2,
  vec3,
  vec4,
} from 'claude-code/shader'
import type { Buffer } from 'claude-code/shader'

const KOI = 11
const MEALS = 4
const PELLETS = 6
const MEAL_LIFE = 6
// Rings closer together than this would flash, and a scene that flashes is frozen.
const RING_GAP = 0.45
const SEGMENTS = 14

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
  return vec2(clamp(x, 0.05, 0.95) * size.x, size.y * (0.4 + 0.35 * hash(key, 92)))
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

const onScreen = (at: number) => vec2((at / size) * 2 - 1)
const corner = (n: number) => vec2((n % 2) * 2 - 1, floor(n / 2) * 2 - 1)

// 1 on open water, less in the column where the words are.
const clearOfText = (x: number) => {
  const box = seat.at(vec2(0, 0))
  const left = box.x * size.x
  const right = box.z * size.x
  const inside = smoothstep(left - 70, left + 30, x) * smoothstep(right + 70, right - 30, x)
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
// The seed is below 0 for a click too soon after the last ring to have its own.
const meals: Buffer = buffer({ size: [MEALS, 1], float: 32, filter: 'nearest' }, p => {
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
    for (let k = 0; k < MEALS; k++) {
      const last = meals.at(vec2(k, 0))
      if (last.w > 0 && last.z > 0 && last.z < RING_GAP) {
        isSoon = 1
      }
    }
    return vec4(click, 0.001, (1 + fract(time * 0.37) * 50) * (1 - 2 * isSoon))
  }
  const was = meals.at(vec2(max(slot - isClicked, 0), 0))
  const age = was.z > 0 && was.z < MEAL_LIFE ? was.z + dt : 0
  return vec4(was.xy, age, was.w)
})

// Where koi i wanders when nothing calls it.
const wander = (i: number) => {
  const pace = 0.045 + 0.04 * hash(i, 3)
  return vec2(
    size.x * (0.5 + 0.45 * sin(time * pace + hash(i, 1) * 6.28)),
    size.y * (0.5 + 0.42 * sin(time * pace * 1.37 + hash(i, 2) * 6.28)),
  )
}

// Row 0: x, y, heading, tail beat. Row 1: speed, turn, keenness, 1 once placed.
const koi: Buffer = buffer({ size: [KOI, 2], float: 32, filter: 'nearest' }, p => {
  const i = floor(p.cell.x)
  const isPlace = p.cell.y < 1
  const now = koi.at(vec2(i, 0))
  const go = koi.at(vec2(i, 1))
  if (go.w < 0.5) {
    return isPlace ? vec4(wander(i), hash(i, 5) * 6.28, hash(i, 6) * 6.28) : vec4(30, 0, 0, 1)
  }
  const tick = min(dt, 0.05)
  const at = vec2(now.xy)

  let goal = wander(i)
  let keen = 0
  for (const one of pointers) {
    const near = one.gone > 0 ? 0 : smoothstep(430, 170, length(one.at - at))
    if (near > keen) {
      // They circle the pointer, each in its own place, rather than pile up.
      const turn = time * 0.5 + i * 2.4
      keen = near * 0.55
      goal = vec2(one.at + vec2(cos(turn), sin(turn)) * (55 + 45 * hash(i, 7)))
    }
  }
  for (let k = 0; k < MEALS; k++) {
    const meal = meals.at(vec2(k, 0))
    if (meal.z > 0 && length(meal.xy - at) < 950 && keen < 1) {
      const turn = i * 2.4
      keen = 1
      goal = vec2(meal.xy + vec2(cos(turn), sin(turn)) * (14 + 26 * hash(i, 8)))
    }
  }

  const gap = vec2(goal - at)
  const far = length(gap)
  let aim = vec2(gap / max(far, 1))
  for (let k = 0; k < KOI; k++) {
    const other = vec2(at - koi.at(vec2(k, 0)).xy)
    const apart = length(other)
    if (apart > 0.5) {
      aim = vec2(aim + (other / apart) * smoothstep(85, 20, apart) * 0.9)
    }
  }
  const off = atan(aim.y, aim.x) - now.z
  const turning = clamp(atan(sin(off), cos(off)) * 1.5, -1, 1) * mix(0.8, 2.5, keen)
  const pace = (24 + 20 * hash(i, 4)) * (1 + 0.9 * v.busy) + 115 * keen
  const speed = mix(go.x, pace * (0.3 + 0.7 * smoothstep(0, 110, far)), 1 - exp(-tick * 1.6))

  if (isPlace) {
    return vec4(
      at + vec2(cos(now.z), sin(now.z)) * speed * tick,
      mod(now.z + turning * tick, 2 * PI),
      mod(now.w + tick * (1.6 + speed * 0.07), 2 * PI),
    )
  }
  return vec4(speed, mix(go.y, turning, 1 - exp(-tick * 4)), keen, 1)
})

const koiLength = (i: number) => 92 + 52 * hash(i, 9)

// A point on koi i: `s` runs nose to tail, `out` sideways in points.
const onKoi = (i: number, s: number, out: number) => {
  const now = koi.at(vec2(i, 0))
  const go = koi.at(vec2(i, 1))
  const long = koiLength(i)
  const beat = sin(now.w - s * 4) * (0.012 + 0.07 * s * s)
  const arc = go.y * 0.16 * (s - 0.35) * (s - 0.35)
  const ahead = vec2(cos(now.z), sin(now.z))
  const left = vec2(-ahead.y, ahead.x)
  return vec2(now.xy + ahead * (0.4 - s) * long + left * ((beat + arc) * long + out))
}

// Half the width at `s`, as a part of the length: a body, then a fanned tail.
const girth = (s: number) => {
  const body = 0.112 * pow(max(sin(PI * pow(clamp(s / 0.84, 0, 1), 0.62)), 0), 0.72)
  const tail = smoothstep(0.76, 1, s) * 0.1
  return max(body, 0.014) * step(s, 0.84) + tail + 0.014 * step(0.84, s)
}

const koiBody = (n: number, i: number, shift: number) => {
  const s = quot(n, 2) / SEGMENTS
  const side = (n % 2) * 2 - 1
  const at = vec2(onKoi(i, s, side * girth(s) * koiLength(i)) + shift)
  return { at: onScreen(at), a: vec4(s, side, i, clearOfText(at.x)) }
}

const tailCut = (s: number, side: number) =>
  smoothstep(1, 0.95, s - 0.13 * abs(side) + 0.13) * (1 - 0.45 * smoothstep(0.8, 1, s))

const shadows = shapes(
  { count: SEGMENTS * 2 + 2, instances: KOI, cover: 0.25, draw: 'strip' },
  (n, i) => koiBody(n, i, vec2(12, -18)),
  spot => {
    const a = spot.a
    return vec4(0, 0, 0, 0.34 * smoothstep(1, 0.35, abs(a.y)) * smoothstep(1, 0.8, a.x))
  },
)

const fins = shapes(
  { count: 4, instances: KOI * 2, cover: 0.1, draw: 'strip' },
  (n, which) => {
    const i = quot(which, 2)
    const side = (which % 2) * 2 - 1
    const now = koi.at(vec2(i, 0))
    const long = koiLength(i)
    const turn = now.z + side * (2.15 + 0.22 * sin(now.w * 1 + 1))
    const ahead = vec2(cos(turn), sin(turn))
    const c = corner(n)
    const root = onKoi(i, 0.27, side * 0.085 * long)
    const at = vec2(root + ahead * (c.x * 0.5 + 0.5) * long * 0.2 + vec2(-ahead.y, ahead.x) * c.y * long * 0.075)
    return { at: onScreen(at), a: vec4(c.x * 0.5 + 0.5, c.y, i, clearOfText(at.x)) }
  },
  spot => {
    const a = spot.a
    const wide = 0.25 + 0.75 * sqrt(max(a.x, 0))
    const shape = smoothstep(wide, wide * 0.7, abs(a.y)) * smoothstep(1, 0.85, a.x + 0.25 * a.y * a.y)
    const light = 0.4 * shape * a.w
    return vec4(vec3(0.86, 0.66, 0.5) * light, light)
  },
)

const bodies = shapes(
  { count: SEGMENTS * 2 + 2, instances: KOI, cover: 0.25, draw: 'strip' },
  (n, i) => koiBody(n, i, vec2(0)),
  spot => {
    const a = spot.a
    const s = a.x
    const side = a.y
    const i = floor(a.z + 0.5)
    const kind = i % 4
    const white = vec3(0.86, 0.83, 0.75)
    const orange = vec3(0.9, 0.34, 0.09)
    const gold = vec3(0.9, 0.6, 0.18)
    const patch = smoothstep(0.47, 0.55, noise(s * 4.6 + i * 7.3, side * 0.9 + i * 3.1))
    const spots = smoothstep(0.64, 0.7, noise(s * 8 + i * 5.7, side * 1.7 + i * 9.2))

    let color = vec3(mix(white, orange, patch))
    if (kind > 0.5 && kind < 1.5) {
      color = vec3(mix(orange, gold, patch * 0.6))
    }
    if (kind > 1.5 && kind < 2.5) {
      color = vec3(mix(color, vec3(0.05, 0.05, 0.06), spots))
    }
    if (kind > 2.5) {
      color = vec3(mix(gold, white, patch * 0.7))
    }
    // Rounder down the sides, with a lit back and two eyes.
    const round = 1 - 0.55 * side * side
    const back = exp(-side * side * 14) * smoothstep(0.08, 0.3, s) * smoothstep(0.8, 0.5, s) * 0.16
    const eye = smoothstep(0.04, 0.02, length(vec2(s - 0.105, (abs(side) - 0.74) * 0.09)))
    color = vec3(color * round + back)
    color = vec3(mix(color, vec3(0.02), eye * 0.9))
    color = vec3(mix(color, vec3(0.02, 0.11, 0.1), 0.2))
    const shape = smoothstep(1, 0.82, abs(side)) * tailCut(s, side) * smoothstep(0, 0.02, s)
    const light = shape * (0.35 + 0.65 * a.w)
    return vec4(color * 0.86 * a.w * light, light)
  },
)

const water = picture(p => {
  const at = p.point
  const drift = time * 0.03
  const murk = noise(at.x * 0.0035 + drift, at.y * 0.0045) * 0.65 + noise(at.x * 0.011, at.y * 0.012 - drift) * 0.35
  let color = mix(vec3(0.01, 0.052, 0.056), vec3(0.03, 0.125, 0.112), murk)

  // Slow light on the pond's floor.
  const bendX = at.x * 0.016 + 1.6 * sin(at.y * 0.011 + time * 0.16)
  const bendY = at.y * 0.018 + 1.6 * sin(at.x * 0.012 - time * 0.13)
  const net = 1 - abs(sin(bendX) + cos(bendY)) * 0.5
  color = vec3(color + vec3(0.03, 0.085, 0.07) * pow(max(net, 0), 7) * clearOfText(at.x))

  const edge = length(vec2(p.uv.x - 0.5, p.uv.y - 0.5))
  return vec4(color * (1 - 0.45 * smoothstep(0.35, 0.75, edge)), 1)
})

const pellets = shapes(
  { count: 4, instances: MEALS * PELLETS, cover: 0.05, draw: 'strip' },
  (n, which) => {
    const meal = meals.at(vec2(quot(which, PELLETS), 0))
    const key = which + meal.w
    const turn = hash(key, 12) * 6.28
    const far = 10 + 30 * sqrt(hash(key, 13)) * (1 - exp(-meal.z * 2))
    const eaten = 2.2 + 3.4 * hash(key, 14)
    const c = corner(n)
    return {
      at: onScreen(meal.xy + vec2(cos(turn), sin(turn)) * far + c * 5),
      a: vec4(c, smoothstep(eaten, eaten - 0.4, meal.z), 0),
      hide: meal.z <= 0,
    }
  },
  spot => {
    const light = smoothstep(0.9, 0.55, length(spot.a.xy)) * spot.a.z
    return vec4(vec3(0.66, 0.44, 0.22) * light, light)
  },
)

// x and y as parts of the window, then the radius in points.
const PADS = table([
  [0.045, 0.16, 78],
  [0.13, 0.07, 54],
  [0.955, 0.2, 84],
  [0.875, 0.08, 58],
  [0.035, 0.83, 62],
  [0.965, 0.86, 72],
  [0.89, 0.95, 48],
  [0.115, 0.95, 46],
  [0.15, 0.27, 36],
  [0.975, 0.52, 42],
])

const padAt = (i: number) => {
  const pad = PADS.at(i)
  return vec2(
    pad.x * size.x + 5 * sin(time * 0.21 + i * 1.7),
    pad.y * size.y + 5 * cos(time * 0.17 + i * 2.3),
  )
}

const pads = shapes(
  { count: 4, instances: 20, cover: 0.45, draw: 'strip' },
  (n, which) => {
    // Every shadow first, then the pads themselves.
    const i = which % 10
    const isShadow = which < 10 ? 1 : 0
    const c = corner(n)
    const turn = hash(i, 31) * 6.28 + 0.06 * sin(time * 0.19 + i)
    const spin = vec2(c.x * cos(turn) - c.y * sin(turn), c.x * sin(turn) + c.y * cos(turn))
    return {
      at: onScreen(padAt(i) + spin * PADS.at(i).z + vec2(9, -13) * isShadow),
      a: vec4(c, isShadow, i),
    }
  },
  spot => {
    const a = spot.a
    const r = length(a.xy)
    const angle = atan(a.y, a.x)
    const rim = 0.95 + 0.02 * sin(angle * 5 + a.w)
    const notch = smoothstep(0.16, 0.2, abs(angle) + 0.12 * smoothstep(0.35, 0, r))
    const shape = smoothstep(rim, rim - 0.025, r) * notch
    if (a.z > 0.5) {
      return vec4(0, 0, 0, shape * 0.4)
    }
    const vein = smoothstep(0.9, 1, cos(angle * 13)) * smoothstep(0.05, 0.3, r) * smoothstep(0.95, 0.6, r)
    let color = mix(vec3(0.05, 0.19, 0.1), vec3(0.085, 0.27, 0.13), smoothstep(0.1, 0.95, r))
    color = vec3(color + vec3(0.05, 0.1, 0.04) * vein + vec3(0.07, 0.11, 0.05) * smoothstep(rim - 0.08, rim - 0.02, r))
    return vec4(color * (0.85 + 0.3 * hash(a.w, 33)) * shape, shape)
  },
)

const flowers = shapes(
  { count: 4, instances: 8, cover: 0.06, draw: 'strip' },
  (n, i) => {
    // One is always opening; the eighth opens as the context window fills.
    const open = smoothstep(i / 8 - 0.1, i / 8 + 0.06, v.full)
    const pad = PADS.at(i).z
    const c = corner(n)
    const reach = (0.24 + 0.34 * open) * pad
    const shift = vec2((hash(i, 41) - 0.5) * 0.5, (hash(i, 42) - 0.3) * 0.5)
    return { at: onScreen(padAt(i) + shift * pad + c * reach), a: vec4(c, open, i) }
  },
  spot => {
    const a = spot.a
    const r = length(a.xy)
    const angle = atan(a.y, a.x) + a.w
    const open = a.z
    const petal = (turn: number, far: number) => {
      const edge = far * (0.5 + 0.5 * pow(abs(cos(angle * 4 + turn)), 0.55))
      return smoothstep(edge, edge - 0.07, r)
    }
    const outer = petal(0, 0.97)
    const inner = petal(PI / 2, 0.68)
    const heart = smoothstep(0.24, 0.17, r) * open
    let color = mix(vec3(0.82, 0.6, 0.68), vec3(0.78, 0.33, 0.5), smoothstep(0.25, 0.95, r))
    color = vec3(mix(color, mix(vec3(0.95, 0.84, 0.86), vec3(0.88, 0.52, 0.64), smoothstep(0.1, 0.7, r)), inner))
    color = vec3(mix(color, vec3(0.92, 0.72, 0.25), heart))
    return vec4(color * 0.88 * outer, outer)
  },
)

// One ring a click, and one across the whole pond when Claude finishes.
const ripples = shapes(
  { count: 4, instances: MEALS + 1, cover: 4, draw: 'strip', blend: 'add' },
  (n, i) => {
    const c = corner(n)
    if (i < MEALS) {
      const meal = meals.at(vec2(i, 0))
      const t = clamp(meal.z / 0.95, 0, 1)
      const reach = 24 + 180 * sqrt(t)
      return {
        at: onScreen(meal.xy + c * reach),
        a: vec4(c, reach, (1 - t) * 0.5),
        hide: meal.w < 0 || meal.z <= 0 || meal.z >= 0.95,
      }
    }
    const age = finish.at(vec2(0, 0)).x
    const t = clamp(age / 1.9, 0, 1)
    const reach = 60 + size.x * 0.62 * t
    return {
      at: onScreen(size * 0.5 + c * reach),
      a: vec4(c, reach, (1 - t) * 0.34),
      hide: age <= 0 || age >= 1.9,
    }
  },
  spot => {
    const a = spot.a
    const gap = (length(a.xy) - 0.9) * a.z
    const light = exp((-gap * gap) / 50) * a.w
    return vec4(vec3(0.5, 0.95, 0.82) * light, light)
  },
)

export default shader({
  fps: 30,
  passes: [seat, finish, meals, koi, water, shadows, fins, bodies, pellets, pads, flowers, ripples],
})
