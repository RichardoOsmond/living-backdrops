import type { EngineInterface, Register } from 'claude-code'

import { THEMES } from './themes'

const PLUGIN = 'living-backdrops'
const GALLERY = 'backdrop-gallery'
const MEADOW = 'firefly-meadow'
const PARTY_MS = 10_000
/** The panel's width, in characters, from which two cards fit side by side. */
const WIDE = 76

/** The theme that is on, which new sessions open with, and the one being tried. */
let chosen: string | null = null
let trying: string | null = null

let busy = 0
/** How full the context window is, 0 to 1. */
let full = 0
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

/** The gallery's first line: what shows now, and what happens next. */
const status = () => {
  const tried = find(trying)
  const on = find(chosen)
  if (tried === undefined) {
    return on === undefined ? 'No backdrop is on. Press a picture to try one.' : `${on.name} is on.`
  }
  if (tried === on) {
    return `${tried.name} is on.`
  }

  return on === undefined
    ? `Trying ${tried.name}. It goes away unless you keep it.`
    : `Trying ${tried.name}. ${on.name} comes back unless you keep it.`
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
    full = ((await $.session.usage()).context.percent ?? 0) / 100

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
    if (now !== full) {
      full = now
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

    if (e.props.placement === 'widget') {
      return <Text>{status()}</Text>
    }
    // Two cards side by side once there are two and the panel has the room.
    const width = THEMES.length > 1 && e.props.bodyColumns >= WIDE ? '48%' : '100%'

    return (
      <Box flexDirection="column" gap="md" padding="md">
        <Text weight="medium">{status()}</Text>
        <Box flexWrap="wrap" gap="md">
          {THEMES.map(theme => {
            const isTried = trying === theme.id
            const isOn = chosen === theme.id
            const picture = <Svg source={theme.card} alt={`A picture of ${theme.name}`} />

            return (
              <Box
                key={theme.id}
                width={width}
                flexDirection="column"
                gap="sm"
                padding="sm"
                borderStyle="round"
                borderColor={isTried ? 'suggestion' : isOn ? 'success' : 'promptBorder'}
              >
                {isTried || (isOn && trying === null) ? (
                  picture
                ) : (
                  <Button key={`see:${theme.id}`} plain label={`Preview ${theme.name}`} onPress={() => preview($, theme.id)}>
                    {picture}
                  </Button>
                )}
                <Box justifyContent="space-between" alignItems="center" gap="sm">
                  <Text size="heading" weight="semibold">{theme.name}</Text>
                  {isTried && <Text color="suggestion" weight="medium">Previewing</Text>}
                  {isOn && !isTried && <Text color="success" weight="medium">On</Text>}
                </Box>
                <Text dimColor>{theme.about}</Text>
                {isTried ? (
                  <Box justifyContent="flex-end" gap="sm">
                    <Button key={`back:${theme.id}`} onPress={() => goBack($)}>Go back</Button>
                    <Button key={`keep:${theme.id}`} variant="primary" onPress={() => turnOn($, theme.id)}>Keep</Button>
                  </Box>
                ) : isOn ? (
                  <Box justifyContent="flex-end" gap="sm">
                    <Button key={`off:${theme.id}`} onPress={() => turnOff($)}>Turn off</Button>
                  </Box>
                ) : (
                  <Box justifyContent="flex-end" gap="sm">
                    <Button key={`try:${theme.id}`} onPress={() => preview($, theme.id)}>Preview</Button>
                    <Button key={`on:${theme.id}`} variant="primary" onPress={() => turnOn($, theme.id)}>Turn on</Button>
                  </Box>
                )}
              </Box>
            )
          })}
        </Box>
      </Box>
    )
  })

  on('ui.render', { component: 'Backdrop' }, ($, e, next) => {
    if ((e.surface !== 'desktop' && e.surface !== 'mobile') || e.props.plugin !== PLUGIN) {
      return next(e)
    }
    const theme = find(e.props.scene)
    if (theme === undefined) {
      return next(e)
    }
    const { Shader, Svg } = $.ui.resolve(e)
    const still = <Svg source={theme.scenes[Math.round(full * 4)] ?? theme.scenes[0]!} alt={theme.alt} isInteractive />

    // The engine reads each shader's path here, so every one is written out.
    switch (theme.id) {
      case MEADOW:
        return <Shader module="./firefly-meadow/meadow.ts" values={{ busy, party, moon: full }}>{still}</Shader>
      case 'koi-pond':
        return <Shader module="./koi-pond/pond.ts" values={{ busy, full }}>{still}</Shader>
      case 'rainy-window':
        return <Shader module="./rainy-window/rain.ts" values={{ busy, full }}>{still}</Shader>
      case 'tide-pool':
        return <Shader module="./tide-pool/tide.ts" values={{ busy, full }}>{still}</Shader>
      case 'lantern-festival':
        return <Shader module="./lantern-festival/lanterns.ts" values={{ busy, full }}>{still}</Shader>
      case 'snow-globe':
        return <Shader module="./snow-globe/snow.ts" values={{ busy, full }}>{still}</Shader>
      case 'little-galaxy':
        return <Shader module="./little-galaxy/galaxy.ts" values={{ busy, full }}>{still}</Shader>
      default:
        return next(e)
    }
  })
}
