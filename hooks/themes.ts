import type { ThemeSetArgs } from 'claude-code'

import { MEADOW_CARD } from './firefly-meadow/scene'

export type Theme = {
  /** What the person types and the store keeps, and the scene's name. */
  id: string
  name: string
  about: string
  /** The gallery's picture. */
  card: string
  look: ThemeSetArgs
}

// To add a theme: one entry here, and one case in register.tsx's Backdrop hook.
export const THEMES: readonly Theme[] = [
  {
    id: 'firefly-meadow',
    name: 'Firefly Meadow',
    about: 'A night meadow. Fireflies follow your pointer, and the moon fills as the context window does.',
    card: MEADOW_CARD,
    look: {
      // The chat sits on a glass panel over the scene. Blur there would smear
      // points this small away to nothing, so there is none.
      backdrop: { scene: 'firefly-meadow', glass: { blur: 0, tint: '#080d16', opacity: 0.1 } },
      // A night scene, so the app's words have to be the light ones.
      overrideColorScheme: 'dark',
    },
  },
]
