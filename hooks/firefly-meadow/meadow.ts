// The meadow as the GPU draws it. y points up; lengths are in points.
import {
  PI,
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

const FLIES = 40
const BURSTS = 4
const SPARKS = 12
const BURST_LIFE = 2.6

// busy: Claude is working. party: changing colors. moon: 0 crescent, 1 full.
const v = values({ busy: [0, 1], party: [0, 1], moon: [0, 1] })

const hash = (i: number, k: number) => fract(sin(i * 12.9898 + k * 78.233) * 43758.5453)

// Where firefly i would be with no pointer about: a slow wander near the grass.
const home = (i: number) => {
  const pace = 0.07 + 0.08 * hash(i, 3)
  const x =
    0.03 +
    0.94 * hash(i, 1) +
    0.045 * sin(time * pace + hash(i, 4) * 6.28) +
    0.015 * sin(time * pace * 2.7 + hash(i, 5) * 6.28)
  const y =
    0.07 +
    0.66 * pow(hash(i, 2), 1.35) +
    0.04 * sin(time * pace * 1.3 + hash(i, 6) * 6.28) +
    0.012 * cos(time * pace * 3.1 + hash(i, 7) * 6.28)
  return vec2(x * size.x, y * size.y)
}

// One texel a firefly: its pull off course (x, y), its extra glow, its blink.
// All zero is a good start, so a cleared buffer only lets them drift home.
const flies: Buffer = buffer({ size: [FLIES, 1], float: 32, filter: 'nearest' }, p => {
  const i = floor(p.cell.x)
  const was = flies.at(p.cell)
  const at = home(i)
  let pull = vec2(0)
  let near = 0
  for (const one of pointers) {
    const gap = vec2(one.at - at)
    const here = one.gone > 0 ? 0 : smoothstep(280, 50, length(gap))
    if (here > near) {
      near = here
      pull = vec2(gap * 0.74 * here)
    }
  }
  const ease = 1 - exp(-dt * 1.7)
  const rate = mix(0.17, 0.72, v.busy) * (0.75 + 0.5 * hash(i, 8))
  return vec4(
    mix(was.x, pull.x, ease),
    mix(was.y, pull.y, ease),
    mix(was.z, near, 1 - exp(-dt * 3)),
    fract(was.w + dt * rate),
  )
})

// Trails `busy`: up fast, down slowly. When work ends, the gap between the two
// swells and fades once, and that is the pulse every firefly shares.
const mood: Buffer = buffer({ size: [1, 1], float: 32, filter: 'nearest' }, p => {
  const was = mood.at(p.cell).x
  const rate = v.busy > was ? 4 : 1.1
  return vec4(mix(was, v.busy, 1 - exp(-dt * rate)), 0, 0, 1)
})

// The last four clicks on the bare backdrop: x, y, age (0 is none), seed.
const bursts: Buffer = buffer({ size: [BURSTS, 1], float: 32, filter: 'nearest' }, p => {
  let click = vec2(0)
  let isClicked = 0
  for (const one of pointers) {
    if (one.down > 0.5 && one.age <= 0 && one.over < 0.5) {
      click = vec2(one.at)
      isClicked = 1
    }
  }
  const slot = floor(p.cell.x)
  if (isClicked > 0.5 && slot < 0.5) {
    return vec4(click, 0.001, fract(time * 0.37) * 50)
  }
  const was = bursts.at(vec2(max(slot - isClicked, 0), 0))
  const age = was.z > 0 && was.z < BURST_LIFE ? was.z + dt : 0
  return vec4(was.xy, age, was.w)
})

// 1 on the open meadow, less in the column where the words are.
const clearOfText = (x: number) => {
  const left = composer.x * size.x
  const right = composer.z * size.x
  const inside = smoothstep(left - 70, left + 30, x) * smoothstep(right + 70, right - 30, x)
  return 1 - 0.5 * inside
}

const blade = (x: number, y: number, cell: number, wide: number, tall: number, seed: number) => {
  const h = tall * (0.4 + 0.6 * hash(cell, seed))
  const t = clamp(y / h, 0, 1)
  const sway = sin(time * 0.7 + cell * wide * 0.012 + seed) * 5 + (hash(cell, seed + 1) - 0.5) * 30
  const middle = (cell + 0.5 + (hash(cell, seed + 2) - 0.5) * 0.7) * wide + sway * t * t
  const half = wide * 0.42 * (1 - t) + 0.15
  const gap = x - middle
  return smoothstep(half + 0.8, half - 0.4, sqrt(gap * gap)) * step(y, h)
}

const grass = (x: number, y: number, wide: number, tall: number, seed: number) => {
  const cell = floor(x / wide)
  let cover = 0
  for (let k = -2; k <= 2; k++) {
    cover = max(cover, blade(x, y, cell + k, wide, tall, seed))
  }
  return cover
}

const meadow = picture(p => {
  const at = p.point
  const up = p.uv.y
  let color = mix(vec3(0.085, 0.15, 0.19), vec3(0.026, 0.045, 0.115), smoothstep(0.05, 0.85, up))

  // A few stars, one at most in each 150-point square.
  const square = vec2(floor(at.x / 150), floor(at.y / 150))
  const key = square.x + square.y * 37
  const star = vec2(
    (square.x + 0.15 + 0.7 * hash(key, 21)) * 150,
    (square.y + 0.15 + 0.7 * hash(key, 22)) * 150,
  )
  const shine = (0.78 + 0.1 * sin(time * 0.5 + key)) * step(0.45, hash(key, 23)) * smoothstep(0.35, 0.6, up)
  color = vec3(color + vec3(0.75, 0.82, 1) * shine * smoothstep(2.3, 0.5, length(at - star)))

  // The moon. Its dark edge is an ellipse that crosses over as it fills.
  const radius = 32
  const moon = vec2((at - vec2(size.x * 0.86, size.y - 132)) / radius)
  const away = length(moon)
  const disc = smoothstep(1.03, 0.97, away)
  const edge = mix(0.8, -1.05, v.moon) * sqrt(max(1 - moon.y * moon.y, 0))
  const lit = smoothstep(edge - 0.05, edge + 0.05, moon.x)
  const halo = exp(-away * 0.95) * (0.1 + 0.16 * v.moon)
  color = vec3(mix(color, vec3(0.07, 0.095, 0.15), disc))
  color = vec3(color + vec3(0.62, 0.62, 0.54) * disc * lit * 1.15 + vec3(0.5, 0.58, 0.75) * halo)

  // A far hill, then three rows of grass, the nearest the darkest.
  const hill = 92 + 20 * sin(at.x * 0.0042 + 1) + 9 * sin(at.x * 0.011)
  color = vec3(mix(color, vec3(0.045, 0.085, 0.095), smoothstep(hill + 1, hill - 1, at.y)))
  if (at.y < 130) {
    color = vec3(mix(color, vec3(0.085, 0.2, 0.14), grass(at.x, at.y, 9, 126, 31)))
    color = vec3(mix(color, vec3(0.058, 0.145, 0.1), grass(at.x, at.y, 11, 92, 41)))
    color = vec3(mix(color, vec3(0.032, 0.085, 0.06), grass(at.x, at.y, 13, 58, 51)))
  }
  return vec4(color, 1)
})

const corner = (n: number) => vec2((n % 2) * 2 - 1, floor(n / 2) * 2 - 1)

const onScreen = (at: number) => vec2((at / size) * 2 - 1)

const hue = (i: number) => {
  const turn = time * 0.22 + hash(i, 9)
  const wheel = vec3(
    0.55 + 0.45 * cos(2 * PI * turn),
    0.55 + 0.45 * cos(2 * PI * (turn + 0.33)),
    0.55 + 0.45 * cos(2 * PI * (turn + 0.67)),
  )
  return vec3(mix(vec3(0.86, 0.95, 0.42), wheel, v.party))
}

// a: where in the glow (x, y) and how bright. b: the color.
const glow = (spot: { a: number; b: number }) => {
  const a = vec4(spot.a)
  const r = length(a.xy)
  const soft = pow(max(1 - r, 0), 3) * 0.5
  const core = smoothstep(0.17, 0.03, r) * 0.95
  const light = clamp((soft + core) * a.z, 0, 1)
  return vec4(vec4(spot.b).rgb * light, light)
}

const swarm = shapes(
  { count: 4, instances: FLIES, cover: 0.5, draw: 'strip', blend: 'add' },
  (n, i) => {
    const now = flies.at(vec2(i, 0))
    const at = vec2(home(i) + now.xy)
    const wave = 0.5 + 0.5 * sin(2 * PI * (now.w + hash(i, 10)))
    const blink = 0.26 + 0.74 * wave * wave
    const pulse = clamp((mood.at(vec2(0, 0)).x - v.busy) * 1.5, 0, 1)
    const level = (mix(blink, 1.25, pulse) * 1.25 + now.z * 0.5) * clearOfText(at.x)
    const reach = 30 + 12 * hash(i, 11) + 10 * now.z + 8 * pulse
    const c = corner(n)
    return {
      at: onScreen(at + c * reach),
      a: vec4(c, level, 0),
      b: vec4(hue(i), 1),
    }
  },
  glow,
)

const sparks = shapes(
  { count: 4, instances: BURSTS * SPARKS, cover: 0.25, draw: 'strip', blend: 'add' },
  (n, i) => {
    const from = bursts.at(vec2(quot(i, SPARKS), 0))
    const key = i + from.w
    const age = from.z
    const turn = ((i % SPARKS) + hash(key, 12)) * ((2 * PI) / SPARKS)
    const far = (45 + 115 * hash(key, 13)) * (1 - exp(-age * 1.9))
    const wobble = sin(age * 3 + key) * 6 * age
    const at = vec2(from.x + cos(turn) * far + wobble, from.y + sin(turn) * far + age * 12)
    const fade = clamp(1 - age / BURST_LIFE, 0, 1)
    const c = corner(n)
    return {
      at: onScreen(at + c * (22 + 10 * hash(key, 14))),
      a: vec4(c, fade * smoothstep(0, 0.12, age) * 1.15, 0),
      b: vec4(hue(i + 50), 1),
      hide: age <= 0,
    }
  },
  glow,
)

export default shader({ fps: 30, passes: [flies, mood, bursts, meadow, swarm, sparks] })
