import { expect, test } from 'claude-code/testing'
import type { RenderPropsOf } from 'claude-code'

import { appendDiag, asMessages, cleanTarget, turnTexts, diagEntry, renderEntry, dirsFromTexts, fileLinks, isLocal, rotate, OPEN_CMD, PATH_VAR, REVEAL_CMD, toAbsolute } from './register'

test('log diagnostyczny: wpis z końcówką odpowiedzi, najwyżej max wpisów', () => {
  const entry = diagEntry('2026-11-19T20:00:00Z', { isAborted: false, answer: 'a\n[x](<E:\\a b\\c.html>)' }, ['linki: E:\\a b\\c.html'])
  expect(entry).toContain('answerLen=22')
  expect(entry).toContain('a ⏎ [x](<E:\\a b\\c.html>)')
  expect(entry).toContain('  linki: E:\\a b\\c.html')
  let log = ''
  for (let i = 0; i < 5; i++) log = appendDiag(log, `=== ${i}\nx`, 3)
  expect(log).toBe('=== 2\nx\n=== 3\nx\n=== 4\nx\n')
})

test('link w <...> ze spacjami w pełnej ścieżce (przypadek etapy.html)', () => {
  const t = '- [Robot 3D - etapy](<E:\\Clode code\\VideoLiblary\\Projekty\\Demo skilli\\3d-robot3\\etapy.html>)'
  expect(fileLinks(t).map(l => l.target)).toEqual(['E:\\Clode code\\VideoLiblary\\Projekty\\Demo skilli\\3d-robot3\\etapy.html'])
})

const CWD = 'E:\\Clode code\\VideoLiblary\\Projekty\\CV'
const REPLY = [
  'Gotowe:',
  '- [cv-2-strony.html](cv-2-strony.html)',
  '- {{[PDF](<CV Ewa 2-strony.pdf>)|w stretchu}}',
  '- [kod](src/app.ts:42) i [strona](https://example.com) oraz [kotwica](#terminal/1)',
  '- [brak](nie-ma.txt)',
].join('\n')

const props: RenderPropsOf['AbovePrompt'] = {
  hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 10, bodyColumns: 120, scroll: { offset: 0, bodyRows: 10 }, view: {},
}
const BAR = (surface: 'terminal' | 'desktop', over: Partial<typeof props> = {}) =>
  ({ plugin: 'otworz-plik', surface, component: 'AbovePrompt', props: { ...props, ...over } }) as const

test('linki do plików: tylko lokalne, bez numeru linii i kodowania', () => {
  const links = fileLinks(REPLY).map(l => l.target)
  expect(links).toEqual(['cv-2-strony.html', 'CV Ewa 2-strony.pdf', 'src/app.ts', 'nie-ma.txt'])
  expect(cleanTarget('file:///E:/a%20b/c.pdf')).toBe('E:/a b/c.pdf')
  expect(cleanTarget('/e:/x/y.md#L10')).toBe('e:/x/y.md')
  expect(isLocal('https://x.pl')).toBe(false)
  expect(isLocal('E:\\x\\y.pdf')).toBe(true)
  expect(fileLinks('![obrazek](a.png)')).toEqual([])
  // Pełna ścieżka pliku w kodzie: tak, folder i względna nazwa w kodzie: nie.
  const inCode = fileLinks('Plik: `D:\\Pobrane Claude\\YouTube mp3\\film [60s].mp3`, folder `D:\\Pobrane Claude\\yt-dlp\\venv`, `register.tsx`')
  expect(inCode).toEqual([{ label: 'film [60s].mp3', target: 'D:\\Pobrane Claude\\YouTube mp3\\film [60s].mp3' }])
})

test('ścieżka względna liczona od folderu sesji', () => {
  expect(toAbsolute(CWD, 'cv-2-strony.html')).toBe(`${CWD}\\cv-2-strony.html`)
  expect(toAbsolute(CWD, '../Szuflada/ikona.py')).toBe('E:\\Clode code\\VideoLiblary\\Projekty\\Szuflada\\ikona.py')
  expect(toAbsolute(CWD, 'E:/inne/plik.pdf')).toBe('E:\\inne\\plik.pdf')
})

test('nowa wiadomość z plikami: bieżące idą na koniec starych, bez powtórek', () => {
  const f = (path: string) => ({ path, name: path, isFolder: false })
  const p = (l: { path: string }[]) => l.map(x => x.path)
  const r = rotate([f('E:\\b'), f('E:\\a')], [f('E:\\c'), f('E:\\d')], [f('e:\\A'), f('E:\\e')])
  expect(p(r.current)).toEqual(['e:\\A', 'E:\\e'])
  expect(p(r.older)).toEqual(['E:\\c', 'E:\\d', 'E:\\b'])
  // Odpowiedź bez plików niczego nie zmienia.
  expect(rotate([f('E:\\x')], [], [])).toEqual({ current: [f('E:\\x')], older: [] })
  // Najwyżej 20 starych, zostają najnowsze.
  const many = Array.from({ length: 25 }, (_, i) => f(`E:\\${i}`))
  expect(p(rotate([], many, [f('E:\\n')]).older)).toHaveLength(20)
})

test('foldery ze ścieżek w rozmowie: najnowsze najpierw, ścieżka i jej folder', () => {
  expect(dirsFromTexts(['stary C:\\x\\a.txt', 'Folder E:\\a b\\CV'])).toEqual(['E:\\a b\\CV', 'E:\\a b', 'C:\\x'])
  // Stara ścieżka nie wypada, gdy po niej padło wiele innych folderów.
  const many = Array.from({ length: 120 }, (_, i) => `D:\\inny\\p${i}\\plik.ts`)
  expect(dirsFromTexts(['E:\\a b\\CV\\cv.pdf', ...many])).toContain('E:\\a b\\CV')
})

test('pasek nad polem wpisywania: pliki z ostatniej odpowiedzi otwierają się i pokazują w folderze', async ($, on) => {
  const runs: string[][] = []
  // Sesja zaczęta „bez folderu”: cwd i root to folder startowy (tam plików nie ma),
  // a folder CV jest tylko dodany i pada w rozmowie (np. w wejściu narzędzia Read).
  on('session.cwd', () => ({ value: 'C:\\scratch' }))
  on('session.root', () => ({ value: 'C:\\scratch' }))
  on('session.messages', () => ({ value: [{ type: 'assistant', message: { content: [{ type: 'tool_use', input: { file_path: `${CWD}\\tresc.md` } }] } }] }))
  on('fs.stat', (_, e) => {
    const path = String((e as { path: string }).path)
    if (path.endsWith('nie-ma.txt') || path.startsWith('C:\\scratch')) throw new Error('ENOENT')
    return { value: { kind: 'file', size: 1, mtimeMs: 0, isLink: false } }
  })
  on('process.run', (_, e) => {
    runs.push([e.argv.at(-1)!, e.init?.env?.[PATH_VAR] ?? ''])
    return { value: { exitCode: 0, stdout: '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
  })
  on('turn.complete', ($, e) => ({ text: e.answer }))
  await $.turn.complete({ answer: REPLY, durationMs: 1, isAborted: false, turnId: 't1', reason: 'answer' })

  for (const surface of ['terminal', 'desktop'] as const) {
    runs.length = 0
    const ui = await $.ui.mount(BAR(surface))
    expect(await ui.find({ type: 'Text', text: /cv-2-strony\.html/ })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /nie-ma/ })).toBeUndefined()
    expect(await ui.findAll({ type: 'Button' })).toHaveLength(6)
    await ui.press({ key: 'o-f0' })
    await ui.press({ key: 'r-f1' })
    // Ścieżka (ze spacjami) jedzie w zmiennej środowiskowej, nie w linii poleceń.
    expect(runs).toEqual([
      [OPEN_CMD, `${CWD}\\cv-2-strony.html`],
      [REVEAL_CMD, `${CWD}\\CV Ewa 2-strony.pdf`],
    ])
    await ui.unmount()
  }

  // Po nowej wiadomości (Claude pracuje) i po odpowiedzi bez plików pasek dalej ma te same pliki.
  const busy = await $.ui.mount(BAR('desktop', { isWorking: true }))
  expect(await busy.findAll({ type: 'Button' })).toHaveLength(6)
  await busy.unmount()
  await $.turn.complete({ answer: 'Bez plików.', durationMs: 1, isAborted: false, turnId: 't2', reason: 'answer' })
  const later = await $.ui.mount(BAR('desktop'))
  expect(await later.findAll({ type: 'Button' })).toHaveLength(6)
  expect(await later.find({ key: 'older' })).toBeUndefined()
  await later.unmount()

  // Nowa wiadomość z jednym plikiem: on na dole, poprzednie trzy schowane pod „Stare pliki (3)”.
  await $.turn.complete({ answer: 'Nowy: [tresc.md](tresc.md)', durationMs: 1, isAborted: false, turnId: 't3', reason: 'answer' })
  const fresh = await $.ui.mount(BAR('desktop'))
  expect(await fresh.findAll({ type: 'Button' })).toHaveLength(3)
  expect((await fresh.find({ key: 'older' }))?.props.label).toBe('▸ Stare pliki (3)')
  await fresh.press({ key: 'older' })
  expect(await fresh.findAll({ type: 'Button' })).toHaveLength(9)
  expect(await fresh.find({ type: 'Text', text: /cv-2-strony\.html/ })).toBeDefined()
  await fresh.unmount()
})

test('odpowiedź bez linków do plików: bez paska', async ($, on) => {
  on('turn.complete', ($, e) => ({ text: e.answer }))
  await $.turn.complete({ answer: 'Bez plików, [strona](https://x.pl).', durationMs: 1, isAborted: false, turnId: 't1', reason: 'answer' })
  const ui = await $.ui.mount(BAR('desktop'))
  expect(await ui.findAll({ type: 'Button' })).toHaveLength(0)
  await ui.unmount()
})

test('log rysowania: co pasek dostał', () => {
  expect(renderEntry('desktop', { hasSurvey: false, isCollapsed: true, isWorking: false, maxRows: 6 }, 2)).toBe(
    'rysowanie: surface=desktop hasSurvey=false isCollapsed=true isWorking=false maxRows=6 pliki=2',
  )
})

test('prawy przycisk na linku do pliku: Otwórz i Pokaż w folderze', async ($, on) => {
  const runs: string[][] = []
  on('session.cwd', () => ({ value: CWD }))
  on('session.root', () => ({ value: CWD }))
  on('fs.stat', (_, e) => {
    if (String((e as { path: string }).path).endsWith('nie-ma.html')) throw new Error('ENOENT')
    return { value: { kind: 'file', size: 1, mtimeMs: 0, isLink: false } }
  })
  on('process.run', (_, e) => {
    runs.push([e.argv.at(-1)!, e.init?.env?.[PATH_VAR] ?? ''])
    return { value: { exitCode: 0, stdout: '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
  })
  const MENU = { plugin: 'otworz-plik', surface: 'desktop', component: 'ContextMenu' } as const
  const file = 'E:\\Clode code\\VideoLiblary\\Projekty\\Makro\\TRAFNOSC-WG-TYPU-NEWSOW.html'
  for (const href of [file, 'file:///E:/Clode%20code/VideoLiblary/Projekty/Makro/TRAFNOSC-WG-TYPU-NEWSOW.html']) {
    runs.length = 0
    const ui = await $.ui.mount({ ...MENU, props: { link: { href } } })
    await ui.press({ key: 'menu-open' })
    await ui.press({ key: 'menu-reveal' })
    expect(runs).toEqual([[OPEN_CMD, file], [REVEAL_CMD, file]])
    await ui.unmount()
  }
  for (const href of ['https://x.pl', 'E:\\x\\nie-ma.html', '#terminal/1']) {
    const ui = await $.ui.mount({ ...MENU, props: { link: { href } } })
    expect(await ui.find({ type: 'Button' })).toBeUndefined()
    await ui.unmount()
  }
})

test('tura przedłużona hookiem Stop: link z wcześniejszej wiadomości tej tury', () => {
  const msgs = [
    { type: 'assistant', message: { content: [{ type: 'text', text: 'stara tura [a](a.html)' }] } },
    { type: 'user', message: { content: 'pytanie' } },
    { type: 'assistant', message: { content: [{ type: 'tool_use', input: {} }, { type: 'text', text: 'Gotowe: [przewodnik](g.html)' }] } },
    { type: 'user', message: { content: [{ type: 'tool_result', content: 'x' }] } },
    { type: 'assistant', message: { content: 'koniec po hooku' } },
  ]
  expect(turnTexts(msgs, 1)).toEqual(['Gotowe: [przewodnik](g.html)', 'koniec po hooku'])
  expect(fileLinks(turnTexts(msgs, 1).join('\n')).map(l => l.target)).toEqual(['g.html'])
})

test('historia sesji: tablica wprost albo opakowana', () => {
  expect(asMessages([1, 2])).toEqual([1, 2])
  expect(asMessages({ value: [3] })).toEqual([3])
  expect(asMessages({ messages: [4] })).toEqual([4])
  expect(asMessages('błąd')).toEqual([])
})

test('historia w kształcie API modów: { role, text, toolUses }', () => {
  const msgs = [
    { role: 'user', text: 'zrób przewodnik' },
    { role: 'assistant', text: 'Gotowe: [przewodnik](g.html)', toolUses: [] },
    { role: 'user', text: '', toolResults: [] },
    { role: 'assistant', text: 'uwagi po hooku', toolUses: [] },
  ]
  expect(turnTexts(msgs, 1)).toEqual(['Gotowe: [przewodnik](g.html)', 'uwagi po hooku'])
})
