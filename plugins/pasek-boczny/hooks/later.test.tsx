import { expect, mock, test } from 'claude-code/testing'
import type { EngineInterface, On } from 'claude-code'

import { pencilSvg, plural } from './later'
import { props } from './test-kit'

const CWD = 'E:\Clode code\Skillsy'
const SESSION = { cwd: CWD, surface: 'desktop', isInteractive: true } as never

const setup = (on: On, entries: Record<string, unknown> = {}) => {
  mock.store(on, entries)
  mock.env(on, { CLAUDE_CODE_HOST_SESSION_ID: 'local_here-1', OS: 'Windows_NT' })
  const clock = mock.clock(on, { now: 10 * 60000 })
  on('session.cwd', () => ({ value: CWD }) as never)
  on('ui.open', () => ({ value: { isPlaced: true } }) as never)
  return clock
}

const run = ($: EngineInterface, args: string) => $.command.run({ command: 'later', args })
const side = ($: EngineInterface) =>
  $.ui.mount({ plugin: 'pasek-boczny', surface: 'desktop', component: 'Pane', requestId: 'pasek-boczny', props })

test('panel boczny: bez promptów tylko „zapisz na później” i „lista”', async ($, on) => {
  setup(on)
  const ui = await side($)
  expect(await ui.find({ type: 'Box', props: { key: 'later-block' } } as never)).toBeDefined()
  expect(await ui.find({ key: 'save-draft' })).toBeDefined()
  expect(await ui.find({ key: 'open-list' })).toBeDefined()
  expect(await ui.find({ key: 'send-next' })).toBeUndefined()
  await ui.unmount()
})

test('panel boczny: następny prompt wysyła się kliknięciem i schodzi z listy', async ($, on) => {
  setup(on)
  const sent: string[] = []
  on('prompt.submit', (_$, e) => {
    sent.push(e.text)
    return { text: e.text } as never
  })
  await run($, 'pierwszy')
  await run($, 'drugi')
  const ui = await side($)
  expect((await ui.find({ key: 'send-next' }))?.props.label).toBe('pierwszy')
  expect(await ui.find({ key: 'send-all' })).toBeDefined()
  await ui.press({ key: 'send-next' })
  expect(sent).toEqual(['pierwszy'])
  expect((await ui.find({ key: 'send-next' }))?.props.label).toBe('drugi')
  await ui.unmount()
})

test('„zapisz na później” zabiera tekst z pola promptu i czyści pole', async ($, on) => {
  setup(on)
  const fills: string[] = []
  on('prompt.read', () => ({ value: { text: 'mój szkic', cursor: 9 } }) as never)
  on('prompt.fill', (_$, e) => {
    fills.push(e.text)
    return { isFilled: true } as never
  })
  const ui = await side($)
  await ui.press({ key: 'save-draft' })
  expect(fills).toEqual([''])
  expect((await run($, 'list')).text).toContain('mój szkic')
  await ui.unmount()
})

test('komenda: @grupa trafia do osobnej listy, run wysyła i zdejmuje', async ($, on) => {
  const clock = setup(on)
  const sent: string[] = []
  on('prompt.submit', (_$, e) => {
    sent.push(e.text)
    return { text: e.text } as never
  })
  await run($, 'lokalny')
  await run($, '@blog post o modach')
  expect((await run($, 'list')).text).not.toContain('post o modach')
  expect((await run($, 'all')).text).toContain('@blog · 1')
  expect((await run($, 'run 1')).text).toContain('Wysyłam #1')
  await clock.advance(1)
  expect(sent).toEqual(['lokalny'])
  expect((await run($, 'list')).text).toContain('pusto')
})

test('start sesji przenosi prompty z dawnego moda later', async ($, on) => {
  setup(on)
  on('session.start', ($, e) => ({ cwd: e.cwd }) as never)
  on('command.register', () => ({ value: {} }) as never)
  on('fs.list', () => ({ value: [{ name: 'later_local-mods-abc.json', kind: 'file' }] }) as never)
  on('fs.read', () => ({ value: JSON.stringify({ groups: { Skillsy: [{ text: 'Stary prompt', at: 5 }] } }) }) as never)
  await $.session.start(SESSION)
  expect((await run($, '@Skillsy list')).text).toContain('Stary prompt')
})

test('panel listy pokazuje kolejkę grupy', async ($, on) => {
  setup(on)
  await run($, 'Pierwszy')
  const ui = await $.ui.mount({ plugin: 'pasek-boczny', surface: 'desktop', component: 'Pane', requestId: 'later', props: { ...props, title: 'Na później' } })
  expect(await ui.find({ type: 'Text', text: /1 w kolejce/ } as never)).toBeDefined()
  await ui.unmount()
})

test('odmiana i ołówek', () => {
  expect([1, 2, 5, 12, 22].map(plural)).toEqual(['prompt', 'prompty', 'promptów', 'promptów', 'prompty'])
  expect(pencilSvg()).toContain('#E3A33A')
})
