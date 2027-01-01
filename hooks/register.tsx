import type { EngineInterface, Register } from 'claude-code'

import { meadowSvg } from './firefly-meadow/scene'
import { THEMES } from './themes'

const PLUGIN = 'living-backdrops'
const GALLERY = 'backdrop-gallery'
const MEADOW = 'firefly-meadow'
const PARTY_MS = 10_000

// Swapping the Svg may restart the shader over it, so the Svg's moon moves in
// quarters while the shader's moves with every percent.
const MEADOWS = [0, 0.25, 0.5, 0.75, 1].map(meadowSvg)

/** The theme that is on, which new sessions open with, and the one being tried. */
let chosen: string | null = null
let trying: string | null = null

let busy = 0
let moon = 0
let party = 0
let parties = 0

const find = (id: string | null) => THEMES.find(theme => theme.id === id)

const redraw = ($: EngineInterface) => $.ui.invalidate('ui.render')

/** Shows the theme being tried, else the one that is on, else the app's own. */
const show = async ($: EngineInterface) => {
  const theme = find(trying ?? chosen)
  await (theme === undefined ? $.theme.clear() : $.theme.set(theme.look))
  redraw($)
}

const turnOn = async ($: EngineInterface, id: string) => {
  chosen = id
  trying = null
  await $.store.set('on', id)
  await show($)
}

const turnOff = async ($: EngineInterface) => {
  chosen = null
  trying = null
  await $.store.set('on', null)
  await show($)
}

const preview = async ($: EngineInterface, id: string) => {
  trying = id
  await show($)
}

const goBack = async ($: EngineInterface) => {
  trying = null
  await show($)
}

const openGallery = ($: EngineInterface) => $.ui.open({ id: GALLERY, title: 'Backdrops' })

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    // Another mod may hold a name already. That costs the command, never the theme.
    try {
      await $.command.register({
        name: 'backdrop',
        description: 'Open the backdrop gallery, or turn a backdrop on or off',
        argumentHint: '[name | off]',
        immediate: true,
      })
    } catch (error) {
      $.ui.log(String(error))
    }
    try {
      await $.command.register({
        name: 'fireflies',
        description: 'Turn the Firefly Meadow on or off, or start a party',
        argumentHint: '[party]',
        immediate: true,
      })
    } catch (error) {
      $.ui.log(String(error))
    }
    moon = ((await $.session.usage()).context.percent ?? 0) / 100

    const kept = await $.store.get('on')
    chosen = typeof kept === 'string' && find(kept) !== undefined ? kept : null
    if (chosen !== null) {
      await show($)
    }

    // Nothing was ever chosen: show the gallery once, where it can be seen.
    if (kept === undefined && (await $.store.get('isWelcomed')) !== true) {
      const { isPlaced } = await openGallery($)
      if (isPlaced) {
        await $.store.set('isWelcomed', true)
      }
    }

    return next(e)
  })

  on('command.run', { command: 'backdrop' }, async ($, e) => {
    const word = e.args.trim().toLowerCase()

    if (word === '') {
      await openGallery($)

      return { text: 'The backdrop gallery is open.', isTextDisplayOnly: true }
    }
    if (word === 'off') {
      await turnOff($)

      return { text: 'The backdrop is off.', isTextDisplayOnly: true }
    }
    const theme = find(word)
    if (theme === undefined) {
      return {
        text: `No backdrop is called "${word}". There is: ${THEMES.map(one => one.id).join(', ')}.`,
        isTextDisplayOnly: true,
      }
    }
    await turnOn($, theme.id)

    return { text: `${theme.name} is on.`, isTextDisplayOnly: true }
  })

  on('command.run', { command: 'fireflies' }, async ($, e) => {
    const word = e.args.trim().toLowerCase()
    const isShown = (trying ?? chosen) === MEADOW

    if (word === '') {
      await (isShown ? turnOff($) : turnOn($, MEADOW))

      return {
        text: isShown ? 'The fireflies are off.' : 'The fireflies are out.',
        isTextDisplayOnly: true,
      }
    }
    if (word !== 'party') {
      return {
        text: 'Use /fireflies to turn the meadow on or off, or /fireflies party for 10 seconds of color.',
        isTextDisplayOnly: true,
      }
    }

    party = 1
    const mine = ++parties
    $.clock.after(PARTY_MS, () => {
      // A later party keeps its own full ten seconds.
      if (mine === parties) {
        party = 0
        redraw($)
      }
    })
    if (isShown) {
      redraw($)
    } else {
      await turnOn($, MEADOW)
    }

    return { text: 'Firefly party for 10 seconds!', isTextDisplayOnly: true }
  })

  // Closing the gallery in the middle of a preview is not a yes to it.
  on('ui.close', { id: GALLERY }, async ($, e, next) => {
    const closed = await next(e)
    if (trying !== null) {
      await goBack($)
    }

    return closed
  })

  on('session.state', ($, e, next) => {
    // While Claude waits on an answer the work isn't finished, so keep the pace.
    const now = e.status === 'waiting' ? busy : e.status === 'busy' ? 1 : 0
    if (now !== busy) {
      busy = now
      redraw($)
    }

    return next(e)
  })

  on('session.measure', ($, e, next) => {
    const now = (e.context.percent ?? 0) / 100
    if (now !== moon) {
      moon = now
      redraw($)
    }

    return next(e)
  })

  on('ui.render', { component: 'Pane', requestId: GALLERY }, ($, e) => {
    if (e.surface !== 'desktop' && e.surface !== 'mobile') {
      const { Text } = $.ui.resolve(e)

      return <Text>Backdrops show in the Claude desktop app. Open this session there to choose one.</Text>
    }
    const { Box, Button, Svg, Text } = $.ui.resolve(e)

    return (
      <Box flexDirection="column" gap={1} padding={1}>
        <Text dimColor>Preview shows a backdrop behind your chat. Nothing is saved until you keep it.</Text>
        {THEMES.map(theme => {
          const isTried = trying === theme.id
          const isOn = chosen === theme.id

          return (
            <Box key={theme.id} flexDirection="column" gap={1} padding={1} borderStyle="round" borderColor="promptBorder">
              <Svg source={theme.card} alt={`A picture of ${theme.name}`} />
              <Box justifyContent="space-between" alignItems="center" gap={1}>
                <Text bold>{theme.name}</Text>
                <Text dimColor>{isTried ? 'Previewing' : isOn ? 'On' : 'Off'}</Text>
              </Box>
              <Text>{theme.about}</Text>
              {isTried ? (
                <Box justifyContent="flex-end" gap={1}>
                  <Button key={`back:${theme.id}`} onPress={() => goBack($)}>Go back</Button>
                  <Button key={`keep:${theme.id}`} variant="primary" onPress={() => turnOn($, theme.id)}>Keep</Button>
                </Box>
              ) : isOn ? (
                <Box justifyContent="flex-end" gap={1}>
                  <Button key={`off:${theme.id}`} onPress={() => turnOff($)}>Turn off</Button>
                </Box>
              ) : (
                <Box justifyContent="flex-end" gap={1}>
                  <Button key={`try:${theme.id}`} onPress={() => preview($, theme.id)}>Preview</Button>
                  <Button key={`on:${theme.id}`} variant="primary" onPress={() => turnOn($, theme.id)}>Turn on</Button>
                </Box>
              )}
            </Box>
          )
        })}
      </Box>
    )
  })

  on('ui.render', { component: 'Backdrop' }, ($, e, next) => {
    if ((e.surface !== 'desktop' && e.surface !== 'mobile') || e.props.plugin !== PLUGIN) {
      return next(e)
    }
    const { Shader, Svg } = $.ui.resolve(e)

    switch (e.props.scene) {
      case MEADOW:
        return (
          <Shader module="./firefly-meadow/meadow.ts" values={{ busy, party, moon }}>
            <Svg
              source={MEADOWS[Math.round(moon * 4)] ?? MEADOWS[0]!}
              alt="A dark meadow at night, with fireflies and a moon"
              isInteractive
            />
          </Shader>
        )
      default:
        return next(e)
    }
  })
}
