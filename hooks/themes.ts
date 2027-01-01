import type { ThemeSetArgs } from 'claude-code'

import { MEADOW_CARD, meadowSvg } from './firefly-meadow/scene'
import { POND_CARD, pondSvg } from './koi-pond/scene'
import { LANTERN_CARD, lanternSvg } from './lantern-festival/scene'
import { GALAXY_CARD, galaxySvg } from './little-galaxy/scene'
import { WINDOW_CARD, windowSvg } from './rainy-window/scene'
import { GLOBE_CARD, globeSvg } from './snow-globe/scene'
import { POOL_CARD, poolSvg } from './tide-pool/scene'

export type Theme = {
  /** What the person types and the store keeps, and the scene's name. */
  id: string
  name: string
  about: string
  /** The gallery's picture. */
  card: string
  /** What the scene shows, for someone who can't see it. */
  alt: string
  /** The plain SVG at 0, 1/4, 1/2, 3/4 and all of the context window. */
  scenes: readonly string[]
  look: ThemeSetArgs
}

// Swapping the Svg may restart the shader over it, so the Svg moves in quarters
// while the shader moves with every percent.
const inQuarters = (draw: (full: number) => string) => [0, 0.25, 0.5, 0.75, 1].map(draw)

// The chat sits on a glass panel over the scene. Blur there would smear the
// small things away, so there is none. All are night scenes, so the app's words
// have to be the light ones.
const night = (scene: string, tint: string): ThemeSetArgs => ({
  backdrop: { scene, glass: { blur: 0, tint, opacity: 0.1 } },
  overrideColorScheme: 'dark',
})

// To add a theme: one entry here, and one case in register.tsx's Backdrop hook.
export const THEMES: readonly Theme[] = [
  {
    id: 'firefly-meadow',
    name: 'Firefly Meadow',
    about: 'Fireflies follow your pointer, and a click releases more. The moon fills as the context window does.',
    card: MEADOW_CARD,
    alt: 'A dark meadow at night, with fireflies and a moon',
    scenes: inQuarters(meadowSvg),
    look: night('firefly-meadow', '#080d16'),
  },
  {
    id: 'koi-pond',
    name: 'Koi Pond',
    about: 'Koi swim to your pointer, and a click drops food. Lotus flowers open as the context window fills.',
    card: POND_CARD,
    alt: 'A dark pond from above, with koi and lily pads',
    scenes: inQuarters(pondSvg),
    look: night('koi-pond', '#04110f'),
  },
  {
    id: 'rainy-window',
    name: 'Rainy Window',
    about: 'Wipe the mist with your pointer, or click to send drops running. Mist climbs as the context window fills.',
    card: WINDOW_CARD,
    alt: 'City lights at night through a wet window',
    scenes: inQuarters(windowSvg),
    look: night('rainy-window', '#090b16'),
  },
  {
    id: 'tide-pool',
    name: 'Tide Pool',
    about: 'Your pointer stirs up glowing plankton, and a click sends out a ring. The tide rises as the context window fills.',
    card: POOL_CARD,
    alt: 'A sea pool at night, with jellyfish and glowing plankton',
    scenes: inQuarters(poolSvg),
    look: night('tide-pool', '#050c1a'),
  },
  {
    id: 'lantern-festival',
    name: 'Lantern Festival',
    about: 'Lanterns sway away from your pointer, and a click lets one go. The sky fills as the context window does.',
    card: LANTERN_CARD,
    alt: 'Paper lanterns rising over a lake at night',
    scenes: inQuarters(lanternSvg),
    look: night('lantern-festival', '#12080f'),
  },
  {
    id: 'snow-globe',
    name: 'Snow Globe',
    about: 'Push the snowflakes around, or click for a swirl. Snow piles up as the context window fills.',
    card: GLOBE_CARD,
    alt: 'Snow falling on pines and a cabin at night, inside a glass globe',
    scenes: inQuarters(globeSvg),
    look: night('snow-globe', '#080d18'),
  },
  {
    id: 'little-galaxy',
    name: 'Little Galaxy',
    about: 'Your pointer bends the stars, and a click sets off a supernova. More arms appear as the context window fills.',
    card: GALAXY_CARD,
    alt: 'A violet spiral galaxy among stars',
    scenes: inQuarters(galaxySvg),
    look: night('little-galaxy', '#090713'),
  },
]
