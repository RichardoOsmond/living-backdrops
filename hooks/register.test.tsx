import { expect, mock, test } from 'claude-code/testing'
import type { On } from 'claude-code'

import { THEMES } from './themes'

const GALLERY = {
  plugin: 'living-backdrops',
  component: 'Pane',
  requestId: 'backdrop-gallery',
  props: {
    title: 'Backdrops',
    isFocused: false,
    bodyColumns: 50,
    placement: 'dock',
    scroll: { offset: 0, bodyRows: 40 },
    view: {},
  },
} as const
const BACKDROP = {
  plugin: 'living-backdrops',
  component: 'Backdrop',
  requestId: 'backdrop',
  surface: 'desktop',
  props: { scene: 'firefly-meadow', plugin: 'living-backdrops', glass: false },
} as const
const START = { cwd: '/', surface: 'desktop', isInteractive: true } as const
const ID = 'firefly-meadow'

/** Stands for the engine beneath the mod, and records what reaches it. */
const engine = (on: On, stored: Record<string, unknown> = { isWelcomed: true }, taken = '') => {
  const log: string[] = []
  const kept: unknown[] = []
  const clock = mock.clock(on)
  const store = new Map(Object.entries(stored))
  on('store.get', (_, e) => ({ value: store.get((e as any).key) }) as never)
  on('store.set', (_, e) => {
    const { key, value } = e as any
    store.set(key, value)
    if (key === 'on') kept.push(value)
    return { value: undefined } as never
  })
  on('command.register', (_, e) => {
    const { name } = e as any
    return (name === taken ? { deny: 'taken' } : { value: { command: name } }) as never
  })
  on('ui.log', () => ({ value: undefined }) as never)
  on('session.usage', () => ({
    value: { startedAt: 0, context: { window: 200000, percent: 50 }, rateLimits: [] },
  }) as never)
  on('theme.set', (_, e) => {
    log.push((e as any).backdrop.scene)
    return { value: { isDrawn: true, requestId: 'backdrop' } }
  })
  on('theme.clear', () => {
    log.push('clear')
    return { value: { isDrawn: false, reason: 'cleared' } }
  })
  on('ui.open', () => {
    log.push('open')
    return { value: { isPlaced: true } }
  })
  on('ui.close', () => ({ value: undefined }) as never)
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.state', (_, e) => ({ status: e.status }))
  return { log, kept, clock }
}

const run = (command: string, args = '') => ({ command, args }) as never

const values = async ($: any) => {
  const ui = await $.ui.mount(BACKDROP)
  const shader = await ui.find({ type: 'Shader' })
  await ui.unmount()
  return shader?.props.values
}

test('first run opens the gallery and turns nothing on; later runs stay quiet', async ($, on) => {
  const { log } = engine(on, {})
  await $.session.start(START)
  await $.session.start(START)
  expect(log).toEqual(['open'])
})

test('preview shows a theme unsaved, and Go back undoes it', async ($, on) => {
  const { log, kept } = engine(on)
  await $.session.start(START)
  const ui = await $.ui.mount({ ...GALLERY, surface: 'desktop' })
  await ui.press({ key: `try:${ID}` })
  expect(await ui.find({ type: 'Text', text: /^Previewing$/ })).toBeDefined()
  await ui.press({ key: `back:${ID}` })
  expect(await ui.find({ type: 'Text', text: /^No backdrop is on/ })).toBeDefined()
  expect(log).toEqual([ID, 'clear'])
  expect(kept).toEqual([])
  await ui.unmount()
})

test('pressing the picture previews it, and the first line says so', async ($, on) => {
  const { log, kept } = engine(on)
  await $.session.start(START)
  const ui = await $.ui.mount({ ...GALLERY, surface: 'desktop' })
  await ui.press({ key: `see:${ID}` })
  expect(await ui.find({ type: 'Text', text: /^Trying Firefly Meadow/ })).toBeDefined()
  expect(log).toEqual([ID])
  expect(kept).toEqual([])
  await ui.unmount()
})

test('Keep saves the preview, and Turn off clears it', async ($, on) => {
  const { log, kept } = engine(on)
  await $.session.start(START)
  const ui = await $.ui.mount({ ...GALLERY, surface: 'desktop' })
  await ui.press({ key: `try:${ID}` })
  await ui.press({ key: `keep:${ID}` })
  expect(await ui.find({ type: 'Text', text: /^On$/ })).toBeDefined()
  await ui.press({ key: `off:${ID}` })
  expect(await ui.find({ type: 'Text', text: /^No backdrop is on/ })).toBeDefined()
  expect(log).toEqual([ID, ID, 'clear'])
  expect(kept).toEqual([ID, null])
  await ui.unmount()
})

test('a kept theme shows in a new session; an unknown one shows nothing', async ($, on) => {
  const { log } = engine(on, { on: ID })
  await $.session.start(START)
  expect(log).toEqual([ID])
  expect(await values($)).toEqual({ busy: 0, party: 0, moon: 0.5 })
})

test('a command name another mod holds does not cost the theme', async ($, on) => {
  const { log } = engine(on, { on: ID }, 'fireflies')
  await $.session.start(START)
  expect(log).toEqual([ID])
})

test('a theme a later version dropped is ignored', async ($, on) => {
  const { log } = engine(on, { on: 'gone' })
  await $.session.start(START)
  expect(log).toEqual([])
})

test('/backdrop opens the gallery, turns on by name, turns off, and names what exists', async ($, on) => {
  const { log } = engine(on)
  await $.session.start(START)
  await $.command.run(run('backdrop'))
  await $.command.run(run('backdrop', ID))
  await $.command.run(run('backdrop', 'off'))
  const answer = await $.command.run(run('backdrop', 'nope'))
  expect(answer.text).toMatch(/firefly-meadow/)
  expect(log).toEqual(['open', ID, 'clear'])
})

test('/fireflies still toggles, and a second party gets its own ten seconds', async ($, on) => {
  const { log, clock } = engine(on)
  await $.session.start(START)
  await $.command.run(run('fireflies'))
  await $.command.run(run('fireflies'))
  await $.command.run(run('fireflies', 'party'))
  expect(log).toEqual([ID, 'clear', ID])
  await clock.advance(6000)
  await $.command.run(run('fireflies', 'party'))
  await clock.advance(6000)
  expect((await values($)).party).toBe(1)
  await clock.advance(4100)
  expect((await values($)).party).toBe(0)
})

test('busy lasts through a wait on the person and ends at idle', async ($, on) => {
  engine(on, { on: ID })
  await $.session.start(START)
  const state = ($ as any).session.state
  await state({ status: 'busy' })
  await state({ status: 'waiting', waitingFor: 'permission prompt' })
  expect((await values($)).busy).toBe(1)
  await state({ status: 'idle' })
  expect((await values($)).busy).toBe(0)
})

test('the gallery draws everywhere, with a picture where there can be one', async ($, on) => {
  engine(on)
  await $.session.start(START)
  for (const surface of ['desktop', 'mobile'] as const) {
    const ui = await $.ui.mount({ ...GALLERY, surface })
    expect(await ui.find({ type: 'Svg' })).toBeDefined()
    await ui.unmount()
  }
  for (const surface of ['terminal', 'vscode'] as const) {
    const ui = await $.ui.mount({ ...GALLERY, surface })
    expect(await ui.find({ type: 'Text', text: /desktop app/ })).toBeDefined()
    await ui.unmount()
  }
})

test('every theme has its card, its own shader, and a picture beneath it', async ($, on) => {
  engine(on)
  await $.session.start(START)
  const gallery = await $.ui.mount({ ...GALLERY, surface: 'desktop' })
  const modules = new Set<unknown>()
  for (const theme of THEMES) {
    await gallery.press({ key: `see:${theme.id}` })
    const ui = await $.ui.mount({ ...BACKDROP, props: { ...BACKDROP.props, scene: theme.id } })
    modules.add((await ui.find({ type: 'Shader' }))?.props.module)
    expect(await ui.find({ type: 'Svg' })).toBeDefined()
    await ui.unmount()
  }
  expect(modules.size).toBe(THEMES.length)
  await gallery.unmount()
})

test('trying one theme over another brings the first back', async ($, on) => {
  const { log, kept } = engine(on, { on: ID })
  await $.session.start(START)
  const ui = await $.ui.mount({ ...GALLERY, surface: 'desktop', props: { ...GALLERY.props, bodyColumns: 100 } })
  await ui.press({ key: 'see:koi-pond' })
  expect(await ui.find({ type: 'Text', text: /^Trying Koi Pond. Firefly Meadow comes back/ })).toBeDefined()
  await ui.press({ key: 'back:koi-pond' })
  await ui.press({ key: 'on:tide-pool' })
  expect(log).toEqual([ID, 'koi-pond', ID, 'tide-pool'])
  expect(kept).toEqual(['tide-pool'])
  await ui.unmount()
})
