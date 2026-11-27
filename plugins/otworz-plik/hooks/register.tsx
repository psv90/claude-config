// otworz-plik: gdy ostatnia odpowiedź Claude'a linkuje pliki lokalne (markdown `[nazwa](ścieżka)`),
// nad polem wpisywania stoi pasek z wierszem dla każdego pliku i dwoma przyciskami:
// - „Otwórz”: plik w domyślnym programie Windows (HTML w przeglądarce, PDF w czytniku),
// - „Pokaż w folderze”: Eksplorator z zaznaczonym plikiem.
// Ścieżki względne liczone są od folderu sesji. Linki do stron (http) i kotwice (#...) są pomijane,
// tak samo pliki, których nie ma na dysku. Drzewo innych modów (np. cc-stretch) zostaje: `await next(e)`.
import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { FoundFile } from '../types'

// Najwięcej plików na jeden blok odpowiedzi, żeby długa lista linków nie zalała ekranu.
const MAX_FILES = 8

export type FileLink = { label: string; target: string }

// Linki markdown z bloku: `[nazwa](cel)` albo `[nazwa](<cel ze spacjami>)`, bez obrazków `![...]`.
export function fileLinks(text: string): FileLink[] {
  const out: FileLink[] = []
  const re = /(!?)\[([^\]\n]*)\]\((?:<([^>\n]+)>|([^)\s]+))(?:\s+"[^"]*")?\)/g
  for (const m of text.matchAll(re)) {
    if (m[1]) continue
    const target = cleanTarget(m[3] ?? m[4] ?? '')
    if (!target || !isLocal(target)) continue
    if (out.some(l => samePath(l.target, target))) continue
    out.push({ label: m[2]!.replace(/[`*_]/g, '').trim(), target })
  }
  // Pełna ścieżka pliku w `kodzie` (np. `D:\Pobrane\film.mp3`) też się liczy; tylko z rozszerzeniem,
  // żeby wzmianki o folderach i względne nazwy w kodzie nie zaśmiecały paska.
  for (const m of text.matchAll(/`([A-Za-z]:[\\/][^`\r\n]*\.[A-Za-z0-9]{1,6})`/g)) {
    const target = cleanTarget(m[1]!)
    if (out.some(l => samePath(l.target, target))) continue
    out.push({ label: baseName(target), target })
  }
  return out
}

// Cel linku bez `file:///`, bez kodowania %20, bez numeru linii (`plik.ts:42`, `#L42`).
export function cleanTarget(raw: string): string {
  let t = raw.trim()
  if (/^file:\/\//i.test(t)) t = t.replace(/^file:\/\/\/?/i, '')
  try {
    t = decodeURIComponent(t)
  } catch {
    // Zostaje jak było.
  }
  t = t.replace(/#L?\d+(-L?\d+)?$/i, '')
  t = t.replace(/(\.[A-Za-z0-9]+):\d+(:\d+)?$/, '$1')
  // `/e:/folder/plik` (zapis z file:///) -> `e:/folder/plik`
  if (/^\/[A-Za-z]:[\\/]/.test(t)) t = t.slice(1)
  return t
}

// Ścieżka na dysku, nie adres strony ani kotwica w aplikacji (`#terminal/1`, `mailto:`).
export function isLocal(target: string): boolean {
  if (target.startsWith('#')) return false
  if (/^[A-Za-z]:[\\/]/.test(target)) return true
  if (/^[a-z][a-z0-9+.-]*:/i.test(target)) return false
  if (/^[\\/]{2}/.test(target)) return false
  return true
}

function samePath(a: string, b: string): boolean {
  return a.replace(/\\/g, '/').toLowerCase() === b.replace(/\\/g, '/').toLowerCase()
}

// Pełna ścieżka Windows: względna liczona od folderu sesji, ukośniki jako `\`, bez `.` i `..`.
export function toAbsolute(cwd: string, target: string): string {
  const isAbs = /^[A-Za-z]:[\\/]/.test(target)
  const joined = (isAbs ? target : `${cwd.replace(/[\\/]+$/, '')}/${target}`).replace(/\\/g, '/')
  const [drive, ...rest] = joined.split('/')
  const parts: string[] = []
  for (const p of rest) {
    if (!p || p === '.') continue
    if (p === '..') parts.pop()
    else parts.push(p)
  }
  return [drive, ...parts].join('\\')
}

function baseName(path: string): string {
  return path.split(/[\\/]/).filter(Boolean).pop() ?? path
}

// Polecenia PowerShella; ścieżka idzie w zmiennej środowiskowej, nie w argumencie, bo:
// - `explorer.exe plik.html` otwierał okno „Wybierz aplikację” zamiast przeglądarki,
// - `explorer.exe "/select,ścieżka ze spacjami"` (tak cytuje uruchamianie procesu) otwierał Dokumenty.
// Invoke-Item to domyślna akcja Windows (jak dwuklik), a [char]34 to cudzysłów bez cytowania w linii poleceń.
export const PATH_VAR = 'OTWORZ_PLIK'
export const OPEN_CMD = `Invoke-Item -LiteralPath $env:${PATH_VAR}`
export const REVEAL_CMD = `Start-Process explorer.exe -ArgumentList ('/select,' + [char]34 + $env:${PATH_VAR} + [char]34)`
export const psArgv = (command: string) => ['powershell.exe', '-NoProfile', '-NonInteractive', '-WindowStyle', 'Hidden', '-Command', command]

async function launch($: EngineInterface, command: string, path: string) {
  const r = await $.process
    .run(psArgv(command), { env: { [PATH_VAR]: path }, timeoutMs: 15_000 })
    .catch(err => ({ exitCode: -1, stderr: String(err) }))
  if (r.exitCode !== 0) $.ui.log(`otworz-plik: ${path}: ${r.stderr.trim()}`, { to: 'debug' })
}

type Found = FoundFile

// Najwięcej folderów z rozmowy sprawdzanych dla jednego linku (40 nie starczało: ścieżki z nowszej
// pracy w innym projekcie wypychały folder, w którym leżą linkowane pliki).
const MAX_DIRS = 300

// Foldery ze ścieżek bezwzględnych w tekstach, najnowsze najpierw. Z każdej ścieżki dwa kandydaty:
// cała ścieżka (gdy to folder) i jej folder nadrzędny; bez dalszych przodków, żeby lista nie puchła.
// `E:\a b\CV\plik.pdf i dalej` -> `E:\a b\CV\plik.pdf i dalej`, `E:\a b\CV`.
export function dirsFromTexts(texts: string[]): string[] {
  const out: string[] = []
  const seen = new Set<string>()
  const add = (dir: string) => {
    const d = dir.replace(/\//g, '\\').replace(/[\\\s.,;:]+$/, '')
    const key = d.toLowerCase()
    if (d.length < 3 || seen.has(key)) return
    seen.add(key)
    out.push(d)
  }
  const re = /[A-Za-z]:[\\/][^\r\n"'<>|*?`()[\]]*/g
  for (let i = texts.length - 1; i >= 0 && out.length < MAX_DIRS; i--) {
    for (const m of [...texts[i]!.matchAll(re)].reverse()) {
      const p = m[0].trimEnd()
      const j = Math.max(p.lastIndexOf('\\'), p.lastIndexOf('/'))
      // Cała ścieżka tylko wtedy, gdy ostatni człon nie wygląda na plik (bez rozszerzenia).
      if (!/\.[A-Za-z0-9]{1,6}$/.test(p.slice(j + 1))) add(p)
      if (j > 2) add(p.slice(0, j))
    }
  }
  return out.slice(0, MAX_DIRS)
}

// Wszystkie teksty z wiadomości sesji (treść, wejścia narzędzi), bez względu na kształt obiektu.
function collectStrings(v: unknown, out: string[], depth = 0): string[] {
  if (depth > 12) return out
  if (typeof v === 'string') out.push(v)
  else if (Array.isArray(v)) for (const x of v) collectStrings(x, out, depth + 1)
  else if (v && typeof v === 'object') for (const x of Object.values(v)) collectStrings(x, out, depth + 1)
  return out
}

// Pierwszy folder z `bases`, w którym plik istnieje (ścieżka bezwzględna daje ten sam wynik dla każdego).
async function findFile($: EngineInterface, bases: string[], target: string): Promise<Found | undefined> {
  for (const base of bases) {
    const path = toAbsolute(base, target)
    const st = await $.fs.stat(path).catch(() => undefined)
    if (st && (st.kind === 'file' || st.kind === 'dir')) return { path, name: baseName(path), isFolder: st.kind === 'dir' }
  }
  return undefined
}

// Log diagnostyczny: co mod dostał na koniec tury i co z tego znalazł. Najnowsze na dole, najwyżej DIAG_MAX wpisów.
// Plik leży w folderze moda, więc działa na każdym komputerze.
const diagPath = ($: EngineInterface) => `${$.plugin.root}/diag.log`
const DIAG_MAX = 60

export function diagEntry(time: string, e: { agentId?: string; isAborted: boolean; answer?: string }, trace: string[]): string {
  const answer = e.answer ?? ''
  const tail = answer.slice(-400).replace(/\r?\n/g, ' ⏎ ')
  return [
    `=== ${time} agent=${e.agentId ?? '-'} aborted=${e.isAborted} answerLen=${answer.length}`,
    `answer(koniec): ${tail}`,
    ...trace.map(t => `  ${t}`),
  ].join('\n')
}

export function appendDiag(old: string, entry: string, max = DIAG_MAX): string {
  const entries = old.split(/\n(?==== )/).map(s => s.replace(/\n+$/, '')).filter(s => s.trim())
  return [...entries, entry].slice(-max).join('\n') + '\n'
}

async function writeDiag($: EngineInterface, entry: string) {
  const old = await $.fs.read(diagPath($)).catch(() => '')
  await $.fs.write(diagPath($), appendDiag(old, entry)).catch(() => undefined)
}

// Log rysowania paska: wpis tylko przy zmianie tego, co pasek dostał (inaczej każde odświeżenie dopisywałoby wiersz).
let lastRender = ''
export function renderEntry(surface: string, p: { hasSurvey: boolean; isCollapsed?: boolean; isWorking: boolean; maxRows: number }, files: number): string {
  return `rysowanie: surface=${surface} hasSurvey=${p.hasSurvey} isCollapsed=${p.isCollapsed ?? '-'} isWorking=${p.isWorking} maxRows=${p.maxRows} pliki=${files}`
}
async function logRender($: EngineInterface, surface: string, p: Parameters<typeof renderEntry>[1], files: number) {
  const line = renderEntry(surface, p, files)
  if (line === lastRender) return
  lastRender = line
  await writeDiag($, `=== ${new Date().toISOString()} ${line}`)
}

// Pliki z linków w tekście odpowiedzi, które istnieją na dysku (najwyżej MAX_FILES).
// `trace` (opcjonalnie) dostaje opis kroków do logu diagnostycznego.
export async function resolveFiles($: EngineInterface, text: string, trace?: string[]): Promise<Found[]> {
  const links = fileLinks(text)
  trace?.push(`linki: ${links.length ? links.map(l => l.target).join(' | ') : '(brak)'}`)
  if (links.length === 0) return []
  // Sesja przeniesiona do innego folderu (np. ze startowego folderu „bez projektu”)
  // ma cwd w starym miejscu, a root w nowym: szukamy względnych ścieżek w obu.
  const bases = [...new Set(await Promise.all([$.session.root(), $.session.cwd()]))]
  // Folder dodany do sesji (np. projekt, gdy sesja zaczęła się „bez folderu”) nie jest ani cwd,
  // ani root: wtedy szukamy w folderach, które padły w rozmowie. Czytane raz, tylko gdy trzeba.
  let talkDirs: Promise<string[]> | undefined
  const fromTalk = () =>
    (talkDirs ??= $.session.messages().then(
      msgs => dirsFromTexts(collectStrings(msgs, [])),
      () => [],
    ))
  trace?.push(`foldery sesji: ${bases.join(' | ')}`)
  const results = await Promise.all(
    links.slice(0, MAX_FILES).map(
      async l => (await findFile($, bases, l.target)) ?? (await findFile($, await fromTalk(), l.target)),
    ),
  )
  links.slice(0, MAX_FILES).forEach((l, i) => trace?.push(`${results[i] ? 'JEST' : 'BRAK'}: ${l.target}${results[i] ? ` -> ${results[i]!.path}` : ''}`))
  const found = results.filter((f): f is Found => f !== undefined)
  return found.filter((f, i) => found.findIndex(g => samePath(g.path, f.path)) === i)
}

// Teksty wszystkich wiadomości Claude'a od indeksu `from`. Tura przedłużona przez hook Stop
// (np. impeccable) ma kilka odpowiedzi, a `e.answer` to tylko ostatnia - link bywa we wcześniejszej.
// Historia sesji jako tablica: wprost albo opakowana w `{ value }` / `{ messages }`.
export function asMessages(raw: unknown): unknown[] {
  if (Array.isArray(raw)) return raw
  const o = raw as { value?: unknown; messages?: unknown } | null
  if (Array.isArray(o?.value)) return o!.value as unknown[]
  if (Array.isArray(o?.messages)) return o!.messages as unknown[]
  return []
}

export function turnTexts(msgs: unknown[], from: number): string[] {
  const out: string[] = []
  for (const m of msgs.slice(Math.max(0, from))) {
    // Kształt z `$.session.messages()`: `{ role, text, toolUses }`.
    const msg = m as { role?: string; text?: unknown; type?: string; message?: { content?: unknown } }
    if (msg?.role === 'assistant') {
      if (typeof msg.text === 'string' && msg.text) out.push(msg.text)
      continue
    }
    // Zapasowo: surowy wpis transkryptu `{ type, message: { content } }`.
    if (msg?.type !== 'assistant') continue
    const content = msg.message?.content
    if (typeof content === 'string') out.push(content)
    else if (Array.isArray(content))
      for (const b of content as { type?: string; text?: unknown }[])
        if (b?.type === 'text' && typeof b.text === 'string') out.push(b.text)
  }
  return out
}

// Najwięcej starych plików pod przyciskiem „Stare pliki”.
const MAX_OLD = 20

// Nowa wiadomość z plikami: jej pliki stają się bieżące, dotychczasowe bieżące idą na koniec starych
// (najnowsze na dole), bez powtórek i bez plików, które znów są bieżące; najwyżej MAX_OLD starych.
export function rotate(current: Found[], older: Found[], fresh: Found[]): { current: Found[]; older: Found[] } {
  if (fresh.length === 0) return { current, older }
  const isFresh = (f: Found) => fresh.some(n => samePath(n.path, f.path))
  const moved = current.filter(f => !isFresh(f))
  const kept = older.filter(f => !isFresh(f) && !moved.some(m => samePath(m.path, f.path)))
  return { current: fresh, older: [...kept, ...moved].slice(-MAX_OLD) }
}

// Pliki z ostatniej wiadomości, która je miała, i starsze (schowane pod przyciskiem).
const files = atom({ plugin: 'otworz-plik', key: 'files' } as const, [] as Found[])
const olderFiles = atom({ plugin: 'otworz-plik', key: 'olderFiles' } as const, [] as Found[])
const isOlderOpen = atom({ plugin: 'otworz-plik', key: 'isOlderOpen' } as const, false)
// Liczba wiadomości sesji na końcu poprzedniej tury (-1: jeszcze nie wiadomo).
const seenMessages = atom({ plugin: 'otworz-plik', key: 'seenMessages' } as const, -1)

export const register: Register = on => {
  // Pasek nad polem wpisywania, a nie wiersze pod odpowiedzią: odpowiedź rysują też inne mody
  // (np. cc-stretch), które nie przekazują jej dalej, więc hak na AssistantMessage bywał pomijany.
  on('turn.complete', async ($, e, next) => {
    const trace: string[] = []
    if (e.agentId || e.isAborted) trace.push('pominięte: tura subagenta albo przerwana')
    if (!e.agentId && !e.isAborted) {
      // Cała tura: wiadomości od końca poprzedniej tury (pierwsza tura po przeładowaniu - tylko `e.answer`).
      const raw = await $.session.messages().catch(err => `błąd: ${String(err)}`)
      const msgs = asMessages(raw)
      trace.push(`historia: ${Array.isArray(raw) ? 'tablica' : typeof raw} ${msgs.length}`)
      const from = await read($, seenMessages)
      await update($, seenMessages, () => msgs.length)
      const earlier = from >= 0 && from <= msgs.length ? turnTexts(msgs, from) : []
      trace.push(`wiadomości tury: ${earlier.length}`)
      const found = await resolveFiles($, [...earlier, e.answer ?? ''].join('\n'), trace).catch(err => {
        trace.push(`błąd resolveFiles: ${String(err)}`)
        return [] as Found[]
      })
      trace.push(`znalezione: ${found.length} -> ${found.length ? 'pasek odświeżony' : 'pasek bez zmian'}`)
      // Odpowiedź bez plików niczego nie zmienia; z plikami - przesuwa dotychczasowe do „Starych plików”.
      if (found.length) {
        const moved = rotate(await read($, files), await read($, olderFiles), found)
        await update($, files, () => moved.current)
        await update($, olderFiles, () => moved.older)
        await update($, isOlderOpen, () => false)
        $.ui.invalidate('ui.render')
        trace.push(`pasek teraz: ${(await read($, files)).map(f => f.name).join(', ')}`)
      }
    }
    await writeDiag($, diagEntry(new Date().toISOString(), e, trace))
    return next(e)
  })

  // Prawy przycisk na linku do pliku (aplikacja desktopowa): „Otwórz” i „Pokaż w folderze” od razu przy linku,
  // niezależnie od paska nad polem wpisywania.
  on('ui.render', { component: 'ContextMenu' }, async ($, e, next) => {
    const target = cleanTarget(e.props.link?.href ?? '')
    if (!target || !isLocal(target)) return next(e)
    const bases = [...new Set(await Promise.all([$.session.root(), $.session.cwd()]))]
    const f = await findFile($, bases, target)
    if (!f) return next(e)
    const { Box, Button } = $.ui.resolve(e)
    return (
      <Box flexDirection="column">
        <Button key="menu-open" label="Otwórz" onPress={() => void launch($, OPEN_CMD, f.path)} />
        <Button key="menu-reveal" label="Pokaż w folderze" onPress={() => void launch($, REVEAL_CMD, f.path)} />
      </Box>
    )
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const list = await read($, files)
    await logRender($, e.surface, e.props, list.length)
    // Pasek stoi także w trakcie pracy Claude'a: plik ma się dać otworzyć po wysłaniu nowej wiadomości.
    if (e.props.hasSurvey || list.length === 0) return next(e)
    const { Box, Button, Text } = $.ui.resolve(e)
    const below = await next(e).catch(() => null)
    const older = await read($, olderFiles)
    const isOpen = await read($, isOlderOpen)
    // Jeden wiersz pliku; `id` rozróżnia klucze starych (s) i bieżących (f) plików.
    const row = (f: Found, id: string, dim = false) => (
      <Box key={id} flexDirection="row" gap={2} alignItems="center">
        <Text dimColor={dim}>{f.isFolder ? '📁' : '📄'} {f.name}</Text>
        <Button key={`o-${id}`} plain label="Otwórz" onPress={() => void launch($, OPEN_CMD, f.path)} />
        <Button key={`r-${id}`} plain label="Pokaż w folderze" onPress={() => void launch($, REVEAL_CMD, f.path)} />
      </Box>
    )
    return (
      <Box flexDirection="column">
        {below}
        {/* Od góry: przycisk „Stare pliki” (rozwija starsze), potem pliki z ostatniej wiadomości - najnowsze na dole. */}
        <Box key="otworz-plik" flexDirection="column">
          {older.length > 0 ? (
            <Button
              key="older"
              plain
              dimColor
              label={`${isOpen ? '▾' : '▸'} Stare pliki (${older.length})`}
              onPress={() => void update($, isOlderOpen, v => !v)}
            />
          ) : null}
          {isOpen ? older.map((f, i) => row(f, `s${i}`, true)) : null}
          {list.map((f, i) => row(f, `f${i}`))}
        </Box>
      </Box>
    )
  })
}
