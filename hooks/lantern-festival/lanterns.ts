// Paper lanterns rising over a lake, as the GPU draws it. y points up; lengths are in points.
import {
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

const CROWD = 30
const GIFTS = 6
const LANTERNS = CROWD + GIFTS
// Lanterns let go closer together than this would flash, and a scene that flashes is frozen.
const GIFT_GAP = 0.3
/** Where the lake meets the far shore, as a part of the window's height. */
const SHORE = 0.2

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
  const inside = smoothstep(left - 90, left + 50, x) * smoothstep(right + 90, right - 50, x)
  return 1 - 0.55 * inside
}

// Cell 0: the newest click (x, y), its lantern plus 0.5 on its own frame, seconds since.
// Cell 1: trails `busy`, slowly down, and the gap between them is the finish's flare.
const clicks: Buffer = buffer({ size: [2, 1], float: 32, filter: 'nearest' }, p => {
  const was = clicks.at(p.cell)
  if (p.cell.x >= 1) {
    const rate = v.busy > was.x ? 4 : 0.9
    return vec4(mix(was.x, v.busy, 1 - exp(-dt * rate)), 0, 0, 1)
  }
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
  if (isClicked > 0.5 && was.w > GIFT_GAP) {
    return vec4(click, ((floor(was.z) + 1) % GIFTS) + 0.5, 0)
  }
  return vec4(was.xy, floor(was.z), was.w + dt)
})

// Row 0: x, y, seed, age (0 while it waits). Row 1: its speed (x, y), and 1 once placed.
const lanterns: Buffer = buffer({ size: [LANTERNS, 2], float: 32, filter: 'nearest' }, p => {
  const i = floor(p.cell.x)
  const isPlace = p.cell.y < 1
  const now = lanterns.at(vec2(i, 0))
  const go = lanterns.at(vec2(i, 1))
  const shore = size.y * SHORE
  // More of them rise as the context window fills.
  const isWanted = i < mix(8, CROWD, v.full)

  if (i >= CROWD) {
    const click = clicks.at(vec2(0, 0))
    if (fract(click.z) > 0.25 && floor(click.z) === i - CROWD) {
      return isPlace ? vec4(click.xy, fract(time * 0.37) * 40, 0.001) : vec4(0, 50, 0, 1)
    }
    if (now.w <= 0) {
      return vec4(0, 0, 0, 0)
    }
  } else if (go.w < 0.5) {
    const y = shore + (size.y - shore) * (0.08 + 0.9 * hash(i, 2))
    const first = isWanted ? vec4(hash(i, 1) * size.x, y, i, 9) : vec4(0, 0, i, 0)
    return isPlace ? first : vec4(0, 12, 0, 1)
  } else if (now.w <= 0 || now.y > size.y + 90) {
    const seed = fract(time * 0.617 + i * 0.37) * 40
    const next = isWanted
      ? vec4((0.02 + 0.96 * hash(seed, 1)) * size.x, shore + 12 + 60 * hash(seed, 2), seed, 0.001)
      : vec4(0, 0, seed, 0)
    return isPlace ? next : vec4(0, 6, 0, 1)
  }
  if (now.y > size.y + 90) {
    return vec4(0, 0, 0, 0)
  }

  const tick = min(dt, 0.05)
  const at = vec2(now.xy)
  let aim = vec2(
    6 * sin(time * (0.25 + 0.2 * hash(i, 3)) + i * 2) + 4,
    (9 + 13 * hash(i, 4)) * (1 + 1.9 * v.busy),
  )
  for (const one of pointers) {
    const gap = vec2(at - one.at)
    const far = length(gap)
    const near = one.gone > 0 ? 0 : smoothstep(250, 30, far)
    aim = vec2(aim + (gap / max(far, 1)) * near * 150)
  }
  const solo = vec2(at - guide(time))
  const apart = length(solo)
  aim = vec2(aim + (solo / max(apart, 1)) * smoothstep(250, 30, apart) * 130 * seat.at(vec2(0, 0)).y)

  const speed = vec2(mix(go.xy, aim, 1 - exp(-tick * 1.5)))
  if (isPlace) {
    return vec4(clamp(at.x + speed.x * tick, -30, size.x + 30), max(at.y + speed.y * tick, shore * 0.5), now.z, now.w + dt)
  }
  return vec4(speed, 0, 1)
})

const sizeOf = (i: number) => (i < CROWD ? 13 + 17 * hash(i, 4) * hash(i, 4) + 4 * hash(i, 5) : 27)

const flare = () => clamp((clicks.at(vec2(1, 0)).x - v.busy) * 1.5, 0, 1)

// How brightly lantern i burns: a slow waver, and one flare when Claude finishes.
const burn = (i: number, age: number) =>
  (0.8 + 0.12 * sin(time * (0.9 + 0.5 * hash(i, 6)) + i * 3)) * smoothstep(0, i < CROWD ? 2.5 : 0.5, age) * (1 + 0.6 * flare())

const ridge = (x: number, k: number) =>
  size.y * SHORE + (k < 0.5 ? 44 + 26 * sin(x * 0.0037 + 1) + 12 * sin(x * 0.0093) : 15 + 9 * sin(x * 0.0061 + 4) + 4 * sin(x * 0.017))

const skyAt = (up: number) =>
  vec3(mix(vec3(0.235, 0.095, 0.17), vec3(0.058, 0.032, 0.105), smoothstep(SHORE, 0.95, up)) + vec3(0.05, 0.022, 0.012) * flare())

const evening = picture(p => {
  const at = p.point
  const shore = size.y * SHORE
  if (at.y < shore) {
    // The lake: the sky upside down, darker, and broken into slow lines.
    const deep = (shore - at.y) / shore
    const line = sin(at.y * (0.5 - 0.3 * deep) + 1.5 * sin(at.x * 0.013 + time * 0.25) + time * 0.5)
    let water = vec3(skyAt(SHORE + deep * 0.5) * (0.5 - 0.16 * deep))
    water = vec3(water + vec3(0.05, 0.026, 0.035) * smoothstep(0.72, 1, line) * (1 - 0.6 * deep))
    water = vec3(water * mix(0.55, 1, smoothstep(0, 0.1, deep)))
    return vec4(water, 1)
  }

  let color = skyAt(p.uv.y)
  const square = vec2(floor(at.x / 130), floor(at.y / 130))
  const key = square.x + square.y * 37
  const star = vec2((square.x + 0.15 + 0.7 * hash(key, 21)) * 130, (square.y + 0.15 + 0.7 * hash(key, 22)) * 130)
  const shine = step(0.45, hash(key, 23)) * smoothstep(0.45, 0.8, p.uv.y) * 0.55
  color = vec3(color + vec3(1, 0.86, 0.9) * shine * smoothstep(1.9, 0.5, length(at - star)))

  color = vec3(mix(color, vec3(0.105, 0.046, 0.1), smoothstep(1, -1, at.y - ridge(at.x, 0))))
  const near = ridge(at.x, 1)
  color = vec3(mix(color, vec3(0.05, 0.024, 0.058), smoothstep(1, -1, at.y - near)))
  // The village on the shore: small lit windows.
  const house = floor(at.x / 19)
  const spot = vec2((house + 0.3 + 0.4 * hash(house, 31)) * 19, shore + 5 + 7 * hash(house, 32))
  const lamp = step(0.5, hash(house, 33)) * step(0.35, hash(floor(house / 9), 34))
  const gap = length(at - spot)
  color = vec3(color + vec3(1, 0.58, 0.24) * lamp * (0.6 * smoothstep(2.3, 0.9, gap) + 0.1 * exp(-gap * 0.16)))
  return vec4(color, 1)
})

const reflections = shapes(
  { count: 4, instances: LANTERNS, cover: 0.3, draw: 'strip', blend: 'add' },
  (n, i) => {
    const now = lanterns.at(vec2(i, 0))
    const shore = size.y * SHORE
    const c = corner(n)
    const big = sizeOf(i)
    const at = vec2(now.x, shore - 8 - (now.y - shore) * 0.2)
    return {
      at: onScreen(at + vec2(c.x * big * 1.5, c.y * (26 + big))),
      a: vec4(c, burn(i, now.w) * mix(0.6, 1, clearOfText(now.x)), i),
      hide: now.w <= 0,
    }
  },
  spot => {
    const a = spot.a
    const y = spot.uv.y * size.y
    const wave = 0.28 * sin(y * 0.42 + time * 1.1 + a.w)
    const wide = (a.x + wave) * 2.1
    const bars = 0.45 + 0.55 * sin(y * 0.75 + time * 0.8 + a.w * 2)
    const light = exp(-wide * wide) * smoothstep(1, 0.1, abs(a.y)) * bars * a.z * 0.3 * step(y, size.y * SHORE)
    return vec4(vec3(1, 0.46, 0.17) * light, light)
  },
)

const paper = shapes(
  { count: 4, instances: LANTERNS, cover: 0.6, draw: 'strip' },
  (n, i) => {
    const now = lanterns.at(vec2(i, 0))
    const go = lanterns.at(vec2(i, 1))
    const c = vec2(corner(n) * 3.2)
    // It leans the way it is blown.
    const tilt = clamp(go.x * -0.007, -0.55, 0.55) + 0.05 * sin(time * 0.6 + i)
    const spin = vec2(c.x * cos(tilt) - c.y * sin(tilt), c.x * sin(tilt) + c.y * cos(tilt))
    return {
      at: onScreen(now.xy + spin * sizeOf(i)),
      a: vec4(c, burn(i, now.w) * clearOfText(now.x), i),
      hide: now.w <= 0,
    }
  },
  spot => {
    const a = spot.a
    const x = a.x
    const y = a.y
    const i = floor(a.w + 0.5)
    // A paper bag: narrow at the mouth, full at the shoulder, round on top.
    const top = clamp((y - 0.3) / 0.7, 0, 1)
    const half = mix(0.46, 0.76, smoothstep(-1, 0.3, y)) * sqrt(max(1 - top * top, 0)) + 0.001
    const body = smoothstep(half, half - 0.09, abs(x)) * smoothstep(-1, -0.93, y) * step(y, 1)
    const flame = exp(-length(vec2(x * 1.3, (y + 0.72) * 0.85)) * 1.55)
    const hue = mix(vec3(1, 0.4, 0.13), vec3(1, 0.52, 0.2), hash(i, 7))
    const deep = mix(vec3(0.5, 0.1, 0.09), vec3(0.6, 0.2, 0.07), hash(i, 7))
    const rib = 1 - 0.16 * smoothstep(0.86, 1, cos((x / half) * 7.5))
    const round = 1 - 0.3 * (x / half) * (x / half)
    const color = vec3((mix(deep, hue, clamp(flame * 1.7, 0, 1)) + vec3(0.35, 0.34, 0.2) * flame * flame * 1.6) * rib * round)
    const r = length(vec2(x, y + 0.15))
    const halo = vec3(hue * (exp(-r * 1.25) * 0.42 * smoothstep(3, 1.2, r)))
    const cover = body * clamp(a.z * 2.5, 0, 1)
    return vec4((color * cover + halo * (1 - cover)) * a.z, cover)
  },
)

export default shader({ fps: 30, passes: [seat, clicks, lanterns, evening, reflections, paper] })
