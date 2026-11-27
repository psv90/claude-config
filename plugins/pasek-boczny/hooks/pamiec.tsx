// Pamięć projektu (dawny mod pamiec-projektu): gdy sesja startuje w folderze projektu albo Claude
// dotyka plików pod <folder z projektami>\<nazwa>\, panel pokazuje notatkę o tym projekcie z pamięci
// Claude'a: nazwa i kluczowe fakty w wierszu, „więcej” rozwija kartę z całą notatką pod nim.
// Notatkę dobiera po polu `folder:` w jej nagłówku albo po tym, która najczęściej wspomina folder.
import { atom, read, update } from 'claude-code'
import type { EngineInterface, On, PluginOptions, RenderChildren } from 'claude-code'

import type { Index, Note } from '../types'
import { configDir, overlay, type Ctx, type Ev, type PaneEvent } from './lib'
import { santaHatOnBrain } from './swieta'
import { fireworkOnBrain } from './sylwester'

type Options = { projekty: string; pamiec: string }

const index = atom({ plugin: 'pasek-boczny', key: 'pamiecIndex' } as const, {})
const projects = atom({ plugin: 'pasek-boczny', key: 'pamiecProjects' } as const, '')
const project = atom({ plugin: 'pasek-boczny', key: 'pamiecProject' } as const, null)
const isOpen = atom({ plugin: 'pasek-boczny', key: 'pamiecIsOpen' } as const, false)
const dismissed = atom({ plugin: 'pasek-boczny', key: 'pamiecDismissed' } as const, [])

// Ikonka mózgu (desktop) w stylu robotów z innych modów: płaskie kształty, średnie tony czytelne
// na ciemnym i jasnym tle, ciemne „zakręty”. Przy otwartym panelu nad mózgiem świeci iskierka.
export function brainSvg(isOpen: boolean): string {
  const lobe = '#E0899B'
  const fold = '#2A2A28'
  const spark = isOpen
    ? `<path d="M19 1.5l.9 1.9 1.9.9-1.9.9-.9 1.9-.9-1.9-1.9-.9 1.9-.9z" fill="#FFD27A"/>`
    : ''
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="22" height="20" viewBox="0 0 22 20">` +
    // Dwie półkule, pień mózgu i zakręty.
    `<path d="M10.6 3.2c-1.6-1.4-4.4-1-5.3.9-1.9.1-3.2 1.9-2.7 3.7-1.4 1-1.4 3.3.1 4.3-.3 1.9 1.3 3.5 3.2 3.2 1 1.4 3.2 1.6 4.7.4z" fill="${lobe}"/>` +
    `<path d="M11.4 3.2c1.6-1.4 4.4-1 5.3.9 1.9.1 3.2 1.9 2.7 3.7 1.4 1 1.4 3.3-.1 4.3.3 1.9-1.3 3.5-3.2 3.2-1 1.4-3.2 1.6-4.7.4z" fill="${lobe}"/>` +
    `<rect x="9.8" y="15.2" width="2.4" height="3.6" rx="1.1" fill="#C26A7D"/>` +
    `<path d="M11 3.4v12.2" stroke="${fold}" stroke-width=".9" stroke-linecap="round"/>` +
    // Zakręty: faliste linie w poprzek półkul, przesunięte względem siebie (nie układają się w twarz).
    `<path d="M3.8 7.6q1-1 2 0t2 0t1.8-.2M4.2 11.4q1 .9 2 0t2 0t1.6.3M6 14.4q.8-.8 1.7 0t1.6-.1" stroke="${fold}" stroke-width=".85" fill="none" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M12.4 6.4q1 .9 2 0t2 0t1.8.3M12.6 10q1-1 2 0t2 0t1.6-.2M12.8 13.6q.9.8 1.8 0t1.7.1" stroke="${fold}" stroke-width=".85" fill="none" stroke-linecap="round" stroke-linejoin="round"/>` +
    `${spark}</svg>`
  )
}

export function parseNote(file: string, text: string): Note {
  const fm = text.match(/^---\n([\s\S]*?)\n---\n?/)
  const head = fm?.[1] ?? ''
  const field = (k: string) => head.match(new RegExp(`^${k}:\\s*"?(.*?)"?\\s*$`, 'm'))?.[1] ?? ''
  return {
    file,
    name: field('name'),
    description: field('description'),
    folder: field('folder'),
    body: (fm ? text.slice(fm[0].length) : text).trim(),
  }
}

const plain = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ł/g, 'l')

// Projekt -> notatka: ta, która wskazuje folder polem `folder:` (dla folderów, których
// nazwa nic nie mówi), ta, której nazwa pasuje do folderu, albo która najczęściej
// go wspomina. Notatki-centralki (wspominające wiele folderów) ważą mniej.
export function buildIndex(folders: string[], notes: Note[]): Index {
  const spread = new Map(notes.map(n => [n, folders.filter(f => plain(`${n.description}\n${n.body}`).includes(plain(f))).length]))
  const out: Index = {}
  for (const folder of folders) {
    const pinned = notes.find(n => n.folder && plain(n.folder) === plain(folder))
    if (pinned) {
      out[folder] = pinned
      continue
    }
    const needle = plain(folder)
    const words = needle.split(/[^a-z0-9]+/).filter(w => w.length >= 4)
    let best: Note | null = null
    let bestScore = 1
    for (const n of notes) {
      const hay = plain(`${n.description}\n${n.body}`)
      let score = hay.split(needle).length - 1
      if (plain(n.description).includes(needle)) score += 5
      if (words.length && words.every(w => plain(n.name).includes(w.slice(0, 5)))) score += 10
      score /= Math.max(1, (spread.get(n) ?? 0) / 4)
      if (score > bestScore) {
        best = n
        bestScore = score
      }
    }
    if (best) out[folder] = best
  }
  return out
}

// Kluczowe fakty z notatki: port (najpierw z opisu), polecenie startu (pierwsze
// polecenie w `grawisach` albo po „start:”), ścieżka na VPS-ie i opis bez nawiasu
// z folderem i portem.
const COMMAND = /^(start\.bat|node |npm |npx |pnpm |yarn |bun |python|py |electron|uvicorn |\.\\|powershell )/i
export function factsOf(note: Note): { port: string; start: string; vps: string; about: string } {
  const all = `${note.description}\n${note.body}`
  const port = (note.description.match(/port\w*\s*:?\s*(\d{4,5})/i) ?? all.match(/port\w*\s*:?\s*(\d{4,5})/i))?.[1] ?? ''
  const spans = [...note.body.matchAll(/`([^`\n]+)`/g)].map(m => m[1]!.trim())
  const start =
    spans.find(s => COMMAND.test(s)) ?? note.body.match(/\bstart\s*:\s*(.+?)(?=,|\.\s|\.$|\n|$)/im)?.[1]?.trim() ?? ''
  const vps = all.match(/VPS\s+(\/[\w-]+\/)/)?.[1] ?? ''
  const about = note.description
    .replace(/\s*\([^)]*\)/g, '')
    .replace(/^[^—–]+?\s[—–]\s/, '')
    .trim()
  return { port, start, vps, about: about || note.description }
}

// Nazwa projektu ze ścieżki: segment po nazwie folderu z projektami (także w ścieżce względnej).
export function projectIn(path: string, projectsDir: string): string | null {
  const name = projectsDir.split(/[\\/]/).filter(Boolean).pop()
  if (!name) return null
  const esc = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return path.match(new RegExp(`${esc}[\\\\/]+([^\\\\/"'\`]+)`, 'i'))?.[1]?.trim() ?? null
}

// Folder (od korzenia sesji w górę), dla którego Claude prowadzi pamięć:
// <config>/projects/<ścieżka, w której znaki inne niż litery i cyfry to „-”>/memory.
// Pierwszeństwo ma folder z podfolderem Projekty (pamięć zbiorcza), bo sam projekt może mieć
// własną pamięć, w której nie ma notatki o nim samym; bez takiego folderu - najbliższa pamięć.
export async function findMemory($: EngineInterface): Promise<{ base: string; memory: string } | null> {
  const config = await configDir($)
  let nearest: { base: string; memory: string } | null = null
  for (let dir = await $.session.root(); ; ) {
    const memory = `${config}/projects/${dir.replace(/[^a-zA-Z0-9]/g, '-')}/memory`
    if (await $.fs.exists(memory)) {
      if (await $.fs.exists(`${dir}/Projekty`)) return { base: dir, memory }
      nearest ??= { base: dir, memory }
    }
    const up = dir.replace(/[\\/][^\\/]*[\\/]?$/, '')
    if (!up || up === dir) return nearest
    dir = up
  }
}

// Foldery z opcji moda; puste: pamięć z findMemory i jej podfolder Projekty (bez niego sam ten folder).
async function load($: EngineInterface, options: Options) {
  const found = options.pamiec ? null : await findMemory($)
  const memory = options.pamiec || found?.memory
  if (!memory) return
  const base = found?.base ?? (await $.session.root())
  const dir = options.projekty || ((await $.fs.exists(`${base}/Projekty`)) ? `${base}/Projekty` : base)
  const folders = (await $.fs.list(dir)).filter(e => e.kind === 'dir').map(e => e.name)
  const notes: Note[] = []
  for (const f of await $.fs.list(memory)) {
    if (!f.name.endsWith('.md') || f.name === 'MEMORY.md') continue
    const text = await $.fs.read(`${memory}/${f.name}`).catch(() => '')
    if (text) notes.push(parseNote(f.name, text.replace(/\r\n/g, '\n')))
  }
  const built = buildIndex(folders, notes)
  await update($, projects, () => dir)
  await update($, index, () => built)
}
async function show($: EngineInterface, name: string | null) {
  if (!name || name === (await read($, project))) return
  if (!(await read($, index))[name]) return
  await update($, project, () => name)
  await update($, isOpen, () => false)
}

// Foldery z opcji moda (puste: wykrywane same).
export const pamiecOptions = (options: PluginOptions): Options => ({ projekty: String(options.projekty ?? ''), pamiec: String(options.pamiec ?? '') })

// Start sesji (po silniku): komenda /pamiec, indeks notatek i projekt folderu sesji.
export async function pamiecStart($: EngineInterface, opts: Options) {
  await $.command.register({ name: 'pamiec', description: 'Przywraca ukrytą pamięć projektu w panelu bocznym' })
  await load($, opts)
  await show($, projectIn(await $.session.cwd(), await read($, projects)))
}

// Narzędzie Claude'a: plik albo polecenie z folderu projektu pokazuje jego notatkę.
export async function pamiecTool($: EngineInterface, e: Ev<'tool.call'>) {
  if (e.agentId) return
  const input = e as unknown as { file_path?: unknown; path?: unknown; notebook_path?: unknown; command?: unknown }
  const path = String(input.file_path ?? input.notebook_path ?? input.path ?? input.command ?? '')
  await show($, projectIn(path, await read($, projects)))
}

export function pamiecHooks(on: On) {
  // /pamiec: przywraca wszystkie ukryte notatki tej sesji.
  on('command.run', { command: 'pamiec' }, async $ => {
    const hidden = await read($, dismissed)
    if (hidden.length === 0) return { text: 'Pamięć projektu nie jest ukryta.' }
    await update($, dismissed, () => [])
    return { text: `Przywróciłem pamięć projektu: ${hidden.join(', ')}.` }
  })
}

// Wiersz projektu (i rozwinięta karta) albo null, gdy praca nie dotyczy projektu z notatką.
export async function pamiecRow($: EngineInterface, e: PaneEvent, ctx?: Ctx) {
  const name = await read($, project)
  const note = name ? (await read($, index))[name] : undefined
  if (!name || !note || (await read($, dismissed)).includes(name)) return null

  const kit = $.ui.resolve(e)
  const { Box, Text, Button } = kit
  // Obrazki tylko na desktopie (terminal ma kropki i segmenty).
  const Svg = e.surface === 'desktop' && 'Svg' in kit ? kit.Svg : null
  const Markdown = 'Markdown' in kit ? kit.Markdown : null
  const open = await read($, isOpen)
  const f = factsOf(note)
  const facts: [string, string][] = [
    ['port', f.port],
    ['start', f.start],
    ['VPS', f.vps],
  ].filter((p): p is [string, string] => Boolean(p[1]))

  // Wiersz: ikonka mózgu i nazwa, kluczowe fakty (bez faktów: opis), a na końcu „więcej” i po najechaniu „ukryj”.
  const header = (
    <Box key="pamiec-row" flexDirection="row" flexWrap="wrap" columnGap={3} alignItems="center">
      <Box flexShrink={0} flexDirection="row" alignItems="center" gap={1}>
        {Svg ? <Svg source={ctx?.theme === 'swieta' ? overlay(brainSvg(false), santaHatOnBrain(open)) : ctx?.theme === 'sylwester' ? overlay(brainSvg(false), fireworkOnBrain(open)) : brainSvg(open)} alt="pamięć projektu" width={22} height={20} /> : null}
        <Text bold wrap="truncate-end">{name}</Text>
      </Box>
      {facts.length
        ? facts.map(([k, v]) => (
            <Box key={`f-${k}`} flexShrink={0}>
              <Text>
                <Text dimColor>{k} </Text>
                <Text mono>{v}</Text>
              </Text>
            </Box>
          ))
        : <Text dimColor>{f.about}</Text>}
      <Box flexShrink={0} flexDirection="row" gap={1}>
        <Text dimColor>{open ? '▴' : '▾'}</Text>
        <Button key="more" label={open ? 'zwiń' : 'więcej'} plain dimColor onPress={() => update($, isOpen, v => !v)} />
      </Box>
      {/* „ukryj” chowa projekt do końca sesji (notatki nie rusza; /pamiec go przywraca). Wychodzi po najechaniu. */}
      <Box flexShrink={0} gap={1} display="none" hover={{ display: 'flex' }}>
        <Text dimColor>–</Text>
        <Button key="hide" label="ukryj" plain dimColor onPress={() => update($, dismissed, list => [...list, name])} />
      </Box>
    </Box>
  )
  if (!open) return header

  // Karta: etykieta → wartość, a pod nią cała notatka.
  const line = (label: string, value: RenderChildren) => (
    <Box key={`r-${label}`} flexDirection="row" gap={2}>
      <Box width={8} flexShrink={0}>
        <Text dimColor>{label}</Text>
      </Box>
      <Box flexGrow={1} flexShrink={1}>
        {value}
      </Box>
    </Box>
  )
  return (
    <Box key="pamiec" flexDirection="column">
      {header}
      <Box key="card" flexDirection="column" marginTop={1} paddingLeft={2}>
        {line('opis', <Text>{f.about}</Text>)}
        {f.start ? line('uruchom', <Text mono>{f.start}</Text>) : null}
        {f.port ? line('port', <Text mono>{f.port}</Text>) : null}
        {f.vps ? line('VPS', <Text mono>{f.vps}</Text>) : null}
        <Box marginTop={1}>{Markdown ? <Markdown key="note" text={note.body} /> : <Text>{note.body}</Text>}</Box>
      </Box>
    </Box>
  )
}