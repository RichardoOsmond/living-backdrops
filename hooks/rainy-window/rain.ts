// City lights through wet glass, as the GPU draws it. y points up; lengths are in points.
import {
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
  sqrt,
  step,
  time,
  values,
  vec2,
  vec3,
  vec4,
} from 'claude-code/shader'
import type { Buffer } from 'claude-code/shader'

const LIGHTS = 46
const RAIN = 26
const GROUPS = 4
const SPLASH = 6
const DROPS = RAIN + GROUPS * SPLASH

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

// What stands for the pointer then: slow loops, now on one side of the words, now on the other.
const guide = (at: number) => {
  const box = seat.at(vec2(0, 0))
  const x = (box.x + box.z) * 0.5 + ((box.z - box.x) * 0.5 + 0.05) * clamp(cos(at * 0.14) * 1.6, -1, 1)
  return vec2(
    clamp(x, 0.07, 0.93) * size.x + 78 * cos(at * 0.95),
    size.y * (0.46 + 0.09 * sin(at * 0.31)) + 72 * sin(at * 1.3),
  )
}

// Where it clicks for itself: one side of the words or the other.
const soloSpot = () => {
  const box = seat.at(vec2(0, 0))
  const key = floor(time)
  const x = hash(key, 91) > 0.5 ? box.x - 0.05 : box.z + 0.05
  return vec2(clamp(x, 0.05, 0.95) * size.x, size.y * (0.4 + 0.35 * hash(key, 92)))
}
const onScreen = (at: number) => vec2((at / size) * 2 - 1)
const corner = (n: number) => vec2((n % 2) * 2 - 1, floor(n / 2) * 2 - 1)

// 1 at the sides, less in the column where the words are.
const clearOfText = (x: number) => {
  const box = seat.at(vec2(0, 0))
  const left = box.x * size.x
  const right = box.z * size.x
  const inside = smoothstep(left - 210, left + 130, x) * smoothstep(right + 210, right - 130, x)
  return 1 - 0.5 * inside
}

// The street outside, drawn once: a skyline, windows, and lamps out of focus.
const city: Buffer = buffer({ scale: 0.5, float: 16, filter: 'mipmap', once: true }, p => {
  const at = p.point
  let color = mix(vec3(0.24, 0.15, 0.24), vec3(0.045, 0.06, 0.14), smoothstep(0, 0.95, p.uv.y))
  for (let layer = 0; layer < 2; layer++) {
    const wide = 128 - 34 * layer
    const block = floor(at.x / wide)
    const tall = size.y * (0.3 + 0.36 * hash(block, 3 + layer)) * (1 - 0.3 * layer)
    const inside = smoothstep(tall + 3, tall - 3, at.y)
    color = vec3(mix(color, mix(vec3(0.07, 0.07, 0.135), vec3(0.04, 0.045, 0.09), layer), inside))
    const pane = vec2(floor(at.x / 17), floor(at.y / 23))
    const spot = vec2(at.x / 17 - pane.x - 0.5, at.y / 23 - pane.y - 0.5)
    const isLit = step(0.83, hash(pane.x + pane.y * 61, 5 + layer))
    const glass = smoothstep(0.42, 0.2, abs(spot.x)) * smoothstep(0.42, 0.2, abs(spot.y))
    color = vec3(color + vec3(0.5, 0.33, 0.15) * isLit * glass * inside * (0.4 + 0.6 * hash(pane.x + pane.y * 17, 8)))
  }
  for (let i = 0; i < LIGHTS; i++) {
    const spot = vec2(hash(i, 11) * size.x, size.y * (0.03 + 0.66 * pow(hash(i, 12), 1.3)))
    const radius = 13 + 30 * hash(i, 13)
    const r = length(at - spot) / radius
    const disc = smoothstep(1, 0.86, r) * (0.62 + 0.38 * r * r)
    const pick = hash(i, 14)
    let hue = vec3(1, 0.6, 0.22)
    if (pick > 0.45) {
      hue = vec3(1, 0.25, 0.17)
    }
    if (pick > 0.64) {
      hue = vec3(0.2, 0.75, 0.85)
    }
    if (pick > 0.84) {
      hue = vec3(0.95, 0.85, 0.66)
    }
    color = vec3(color + hue * disc * (0.2 + 0.42 * hash(i, 15)))
  }
  return vec4(color, 1)
})

// x: trails `busy`, slowly down, and the gap between them is the finish's glow.
// y, z: the newest click. w: how many there were, plus 0.5 on its own frame.
const clicks: Buffer = buffer({ size: [2, 1], float: 32, filter: 'nearest' }, p => {
  const was = clicks.at(p.cell)
  if (p.cell.x >= 1) {
    const rate = v.busy > was.x ? 4 : 0.9
    return vec4(mix(was.x, v.busy, 1 - exp(-dt * rate)), 0, 0, 1)
  }
  let next = vec4(was.x, was.y, floor(was.z), 1)
  for (const one of pointers) {
    if (one.down > 0.5 && one.age <= 0) {
      next = vec4(one.at, (floor(was.z) + 1) % GROUPS + 0.5, 1)
    }
  }
  if (seat.at(vec2(0, 0)).w <= 0) {
    next = vec4(soloSpot(), (floor(was.z) + 1) % GROUPS + 0.5, 1)
  }
  return next
})

// Every running drop: x, y, radius (0 before it is placed), seed.
const drops: Buffer = buffer({ size: [DROPS, 1], float: 32, filter: 'nearest' }, p => {
  const i = floor(p.cell.x)
  const was = drops.at(p.cell)
  const isRain = i < RAIN
  if (was.z <= 0) {
    const y = isRain ? hash(i, 2) * size.y : -500
    return vec4(hash(i, 1) * size.x, y, 3.6 + 4.2 * hash(i, 3), hash(i, 4) * 40)
  }
  if (!isRain) {
    const click = clicks.at(vec2(0, 0))
    const member = i - RAIN
    if (fract(click.z) > 0.25 && quot(member, SPLASH) === floor(click.z)) {
      const k = member % SPLASH
      const seed = fract(time * 0.71 + k * 0.17) * 40
      return vec4(
        click.x + (k - 2.5) * 21 + 10 * (hash(seed, 21) - 0.5),
        click.y + 26 * (hash(seed, 22) - 0.5),
        5.5 + 4.5 * hash(seed, 23),
        seed,
      )
    }
  }
  // Drops cling, then slip: a slow beat that differs from one to the next.
  const beat = 0.5 + 0.5 * sin(time * (0.9 + hash(was.w, 5)) + was.w)
  const pace = was.z * (3 + 15 * beat * beat * beat) * (1 + 1.1 * v.busy) * (isRain ? 1 : 1.7)
  const y = was.y - pace * min(dt, 0.05)
  const x = was.x + sin(y * 0.035 + was.w) * 7 * min(dt, 0.05) * beat
  if (y > -30) {
    return vec4(x, y, was.z, was.w)
  }
  // Light rain sends back fewer than half of them.
  if (isRain && i < mix(11, RAIN, v.busy)) {
    const seed = fract(time * 0.617 + i * 0.37) * 40
    return vec4(hash(seed, 1) * size.x, size.y + 20 + 160 * hash(seed, 2), 3.6 + 4.2 * hash(seed, 3), seed)
  }
  return vec4(was.x, -40, was.z, was.w)
})

const toStroke = (at: number, from: number, to: number) => {
  const along = vec2(to - from)
  const gap = vec2(at - from)
  const t = clamp(dot(gap, along) / max(dot(along, along), 0.01), 0, 1)
  return length(gap - along * t)
}

// How clear the glass is wiped, 0 to 1. The mist takes about ten seconds to return.
const wiped: Buffer = buffer({ scale: 0.25, float: 16 }, p => {
  let clear = wiped.at(p.cell).x * exp(-dt * 0.16) - dt * 0.012
  for (const one of pointers) {
    if (one.gone <= 0) {
      const from = one.age <= 0 ? one.at : one.was
      clear = max(clear, smoothstep(54, 30, toStroke(p.point, from, one.at)))
    }
  }
  const alone = seat.at(vec2(0, 0)).y
  clear = max(clear, smoothstep(50, 26, toStroke(p.point, guide(time - dt), guide(time))) * alone)
  return vec4(clamp(clear, 0, 1), 0, 0, 1)
})

const trails = shapes(
  { count: 4, instances: DROPS, cover: 0.1, draw: 'strip', into: wiped },
  (n, i) => {
    const drop = drops.at(vec2(i, 0))
    const c = corner(n)
    return {
      at: onScreen(drop.xy + vec2(c.x * drop.z * 1.25, c.y * drop.z * 1.6 + drop.z)),
      a: vec4(c, 0, 0),
      hide: drop.y < -35,
    }
  },
  spot => {
    const light = smoothstep(1, 0.5, length(spot.a.xy)) * 0.85
    return vec4(light, 0, 0, light)
  },
)

// A bead of water in its square of glass: which way it bends light, and how much it covers.
const bead = (at: number, wide: number, seed: number) => {
  const point = vec2(at)
  const cell = vec2(floor(point.x / wide), floor(point.y / wide))
  const key = cell.x + cell.y * 57
  const middle = vec2(
    (cell.x + 0.22 + 0.56 * hash(key, seed)) * wide,
    (cell.y + 0.22 + 0.56 * hash(key, seed + 1)) * wide,
  )
  const radius = wide * (0.06 + 0.16 * pow(hash(key, seed + 2), 1.6)) * step(0.42, hash(key, seed + 3))
  const gap = vec2((point - middle) / max(radius, 0.5))
  const r = length(gap)
  return vec3(gap, smoothstep(1, 0.75, r) * step(0.6, radius))
}

const glow = () => {
  const pulse = clamp((clicks.at(vec2(1, 0)).x - v.busy) * 1.5, 0, 1)
  return 1.25 + 0.6 * pulse
}

const window = picture(p => {
  const clear = wiped.sample(p.uv).x
  // The mist climbs the glass as the context window fills.
  const line = v.full * 1.25 - 0.14 + 0.03 * sin(p.point.x * 0.008) + 0.02 * sin(p.point.x * 0.021 + 1)
  const mist = mix(0.55, 1, smoothstep(line + 0.1, line - 0.1, p.uv.y)) * (1 - clear)
  let color = vec3(city.sample(p.uv, mist * 4.6).rgb * glow() * (1 - 0.22 * mist))
  color = vec3(color + vec3(0.062, 0.074, 0.1) * mist * mist)

  const isMisted = smoothstep(0.55, 0.1, clear)
  const big = bead(p.point, 37, 31)
  const small = bead(p.point, 19, 41)
  const drop = vec3(mix(small, big, step(0.01, big.z)))
  const cover = drop.z * isMisted
  const lens = vec3(city.sample(p.uv - drop.xy * vec2(0.035, 0.06), 1).rgb * glow())
  const shade = 0.75 + 0.5 * smoothstep(-0.9, 0.9, drop.y * -1)
  const shine = smoothstep(0.34, 0.1, length(drop.xy - vec2(-0.35, 0.4))) * 0.2
  color = vec3(mix(color, lens * shade + vec3(0.012, 0.018, 0.026) + shine, cover * 0.85))
  return vec4(color * clearOfText(p.point.x), 1)
})

const runners = shapes(
  { count: 4, instances: DROPS, cover: 0.1, draw: 'strip' },
  (n, i) => {
    const drop = drops.at(vec2(i, 0))
    const c = corner(n)
    return {
      at: onScreen(drop.xy + vec2(c.x * drop.z * 1.15, c.y * drop.z * 1.9)),
      a: vec4(c, clearOfText(drop.x), 0),
      hide: drop.y < -35,
    }
  },
  spot => {
    const a = spot.a
    // Round at the foot, drawn in toward the top.
    const wide = 1 - 0.55 * smoothstep(-0.2, 1, a.y)
    const at = vec2(a.x / wide, a.y)
    const cover = smoothstep(1, 0.8, length(at))
    const lens = vec3(city.sample(spot.uv - at * vec2(0.05, 0.09), 1).rgb * glow())
    const shine = smoothstep(0.3, 0.08, length(at - vec2(-0.3, 0.15))) * 0.32
    const rim = 0.05 * smoothstep(0.5, 0.95, length(at))
    const color = vec3((lens * 1.15 + vec3(0.03, 0.04, 0.055) + shine + rim) * a.z)
    return vec4(color * cover, cover)
  },
)

export default shader({ fps: 30, passes: [seat, city, clicks, drops, wiped, trails, window, runners] })
