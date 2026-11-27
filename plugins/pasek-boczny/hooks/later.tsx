// Na później (dawny mod later): notatnik promptów, których nie chcesz (albo nie możesz, bo skończył się limit)
// wysłać teraz. Każdy projekt ma swoją listę (nazwa folderu), są też własne grupy.
// W panelu bocznym: wiersz z licznikiem, następnym promptem, „zapisz na później” (zabiera tekst z pola promptu)
// i „lista”, która otwiera osobny panel z całą kolejką. Komenda /later działa jak dawniej.
import { atom, read, update } from 'claude-code'
import type { EngineInterface, On } from 'claude-code'

import type { LaterGroups, LaterNote } from '../types'
import { configDir, cut, type Ctx, type Ev, type PaneEvent } from './lib'

const count = atom({ plugin: 'pasek-boczny', key: 'laterCount' } as const, 0)
const first = atom({ plugin: 'pasek-boczny', key: 'laterFirst' } as const, '')
const mirror = atom({ plugin: 'pasek-boczny', key: 'laterGroups' } as const, {} as LaterGroups)
// Grupa pokazana w panelu listy; '' to bieżący projekt.
const selected = atom({ plugin: 'pasek-boczny', key: 'laterSelected' } as const, '')
// Prompt (po `at`), którego „Usuń” czeka na potwierdzenie.
const confirm = atom({ plugin: 'pasek-boczny', key: 'laterConfirm' } as const, '')
const confirmAll = atom({ plugin: 'pasek-boczny', key: 'laterConfirmAll' } as const, false)
// Które czyszczenie czeka na potwierdzenie: '' żadne, 'group' pokazana grupa, 'all' wszystkie grupy.
const confirmClear = atom({ plugin: 'pasek-boczny', key: 'laterConfirmClear' } as const, '' as '' | 'group' | 'all')
// Grupa wysyłana po jednym prompcie na turę; '' gdy żadna.
const draining = atom({ plugin: 'pasek-boczny', key: 'laterDraining' } as const, '')
const addingGroup = atom({ plugin: 'pasek-boczny', key: 'laterAddingGroup' } as const, false)

const STORE_KEY = 'laterGroups'
const PANE = 'later'
const BLOCK = 'later-block'

const HELP = [
  '/later <prompt>            zapisz prompt w tym projekcie',
  '/later @nazwa <prompt>     zapisz w innej grupie (czat, projekt)',
  '/later                     panel z całą listą',
  '/later list                lista tego projektu',
  '/later all                 wszystkie grupy',
  '/later run <nr>            wyślij teraz i usuń z listy',
  '/later use <nr>            wstaw do pola promptu i usuń z listy',
  '/later rm <nr>             usuń',
  'Przed run/use/rm możesz dodać @nazwa, np. /later @blog run 2',
].join('\n')

// Ikonka ołówka (desktop): różowa gumka, szara skuwka, żółty korpus, drewniany czubek z grafitem.
export function pencilSvg(): string {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20">` +
    `<g transform="rotate(45 10 10)">` +
    `<rect x="7.2" y="0.8" width="5.6" height="3.4" rx="1.4" fill="#E0899B"/>` +
    `<rect x="7.2" y="3.8" width="5.6" height="1.8" fill="#8F8D86"/>` +
    `<rect x="7.2" y="5.6" width="5.6" height="9" fill="#E3A33A"/>` +
    `<rect x="9.2" y="5.6" width="1.6" height="9" fill="#C98A1E"/>` +
    `<path d="M7.2 14.6h5.6L10 19.2z" fill="#F0D9B5"/>` +
    `<path d="M9.1 17.7h1.8L10 19.2z" fill="#2A2A28"/>` +
    `</g></svg>`
  )
}

const baseName = (cwd: string) => cwd.split(/[\\/]/).filter(Boolean).pop() ?? cwd

export const plural = (n: number) => {
  if (n === 1) return 'prompt'
  const last = n % 10
  const lastTwo = n % 100
  return last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14) ? 'prompty' : 'promptów'
}

const age = (ms: number) => {
  const m = Math.max(0, Math.round(ms / 60000))
  if (m < 60) return `${m}m`
  const h = Math.round(m / 60)
  if (h < 48) return `${h}h`
  return `${Math.round(h / 24)}d`
}

const oneLine = (text: string, width: number) => cut(text.replace(/\s+/g, ' ').trim(), width)

const listGroup = (name: string, notes: LaterNote[], now: number, width: number) => {
  const textWidth = Math.max(20, width - 12)
  const rows = notes.map((note, i) => `${String(i + 1).padStart(3)}  ${oneLine(note.text, textWidth)}  ${age(now - note.at)}`)
  return [`@${name} · ${notes.length}`, ...rows].join('\n')
}

async function loadGroups($: EngineInterface): Promise<LaterGroups> {
  return ((await $.store.get(STORE_KEY)) as LaterGroups | undefined) ?? {}
}

async function projectGroup($: EngineInterface) {
  return baseName(await $.session.cwd())
}

async function syncCount($: EngineInterface, groups?: LaterGroups) {
  const all = groups ?? (await loadGroups($))
  const notes = all[await projectGroup($)] ?? []
  const head = notes[0]?.text.replace(/\s+/g, ' ').trim() ?? ''
  if ((await read($, first)) !== head) await update($, first, () => head)
  if ((await read($, count)) !== notes.length) await update($, count, () => notes.length)
  await update($, mirror, () => all)
}

async function save($: EngineInterface, groups: LaterGroups) {
  for (const name of Object.keys(groups)) {
    if (groups[name].length === 0) delete groups[name]
  }
  await $.store.set(STORE_KEY, groups)
  await syncCount($, groups)
}

async function take($: EngineInterface, group: string, at: number) {
  const groups = await loadGroups($)
  const note = (groups[group] ?? []).find(one => one.at === at)
  if (!note) return undefined
  groups[group] = groups[group].filter(one => one !== note)
  await save($, groups)
  return note
}

async function addNote($: EngineInterface, group: string, text: string) {
  const clean = text.trim()
  if (!clean) return
  const groups = await loadGroups($)
  const list = groups[group] ?? []
  let at = await $.clock.now()
  // `at` to zarazem id promptu: unikalny w grupie.
  while (list.some(one => one.at === at)) at += 1
  const chat = await currentChat($)
  groups[group] = [...list, { text: clean, at, ...(chat ? { chat } : {}) }]
  await save($, groups)
}

// Zapis do listy bieżącego projektu (np. „+ później” przy propozycji „Co dalej?”).
export async function laterAdd($: EngineInterface, text: string) {
  await addNote($, await projectGroup($), text)
}

// Id tego czatu w aplikacji desktopowej; w zwykłym terminalu go nie ma.
async function currentChat($: EngineInterface) {
  const id = await $.env.get('CLAUDE_CODE_HOST_SESSION_ID').catch(() => undefined)
  return id && /^local_[A-Za-z0-9-]+$/.test(id) ? id : undefined
}

// Dopełnia tekst wiersza do szerokości panelu, żeby wskaźnik nad pustym końcem dalej trzymał przyciski wiersza.
const fill = (text: string, width: number) => text.padEnd(Math.max(text.length, width), ' ')

// To, co stoi po ↗: tytuł tamtego czatu, przycięty.
const chatLabel = (title: string | undefined) => (title ? ` ${oneLine(title, 28)}` : '')

// Tytuły czatów z plików aplikacji desktopowej, czytane raz na czat.
const titles = new Map<string, string>()

async function chatTitle($: EngineInterface, chat: string) {
  const known = titles.get(chat)
  if (known !== undefined) return known
  let title = ''
  try {
    const appData = await $.env.get('APPDATA')
    const account = await $.env.get('CLAUDE_CODE_ACCOUNT_UUID')
    const org = await $.env.get('CLAUDE_CODE_ORGANIZATION_UUID')
    if (appData && account && org) {
      const path = `${appData}\\Claude\\claude-code-sessions\\${account}\\${org}\\${chat}.json`
      const meta = JSON.parse(String(await $.fs.read(path))) as { title?: unknown }
      if (typeof meta.title === 'string') title = meta.title.trim()
    }
  } catch {
    // Czat usunięty albo plik za duży: bez tytułu, link dalej działa.
  }
  titles.set(chat, title)
  return title
}

// Przenosi do czatu linkiem aplikacji desktopowej.
async function openChat($: EngineInterface, chat: string) {
  const url = `claude://claude.ai/epitaxy/${chat}`
  const os = await $.env.get('OS')
  const argv = os === 'Windows_NT' ? ['explorer.exe', url] : (await $.env.get('XDG_CURRENT_DESKTOP')) !== undefined ? ['xdg-open', url] : ['open', url]
  try {
    await $.process.run(argv, { timeoutMs: 10000 })
  } catch {
    $.ui.toast('Nie udało się otworzyć czatu')
  }
}

async function saveDraft($: EngineInterface) {
  const { text } = await $.prompt.read()
  if (!text.trim()) {
    $.ui.toast('Pole promptu jest puste')
    return
  }
  await addNote($, await projectGroup($), text)
  await $.prompt.fill({ text: '', mode: 'replace' })
}

async function openPane($: EngineInterface) {
  await $.ui.open({ id: PANE, title: 'Na później' })
}

async function sendFirst($: EngineInterface) {
  const groups = await loadGroups($)
  const group = await projectGroup($)
  const [next, ...rest] = groups[group] ?? []
  if (!next) return
  groups[group] = rest
  await save($, groups)
  await $.prompt.submit({ text: next.text, asUser: true })
}

// Wysyła prompty grupy po jednym na turę: pierwszy teraz, kolejny po odpowiedzi na poprzedni.
// Prompt schodzi z listy dopiero przy wysłaniu, więc błąd (limit) albo przerwanie zostawia resztę.
async function startSendAll($: EngineInterface, group: string) {
  await update($, confirmAll, () => false)
  await update($, draining, () => group)
  await sendNextQueued($)
}

async function sendNextQueued($: EngineInterface, isTurnEnding = false) {
  const group = await read($, draining)
  if (!group) return
  const groups = await loadGroups($)
  const [next, ...rest] = groups[group] ?? []
  if (!next) {
    await update($, draining, () => '')
    return
  }
  groups[group] = rest
  await save($, groups)
  if (rest.length === 0) await update($, draining, () => '')
  if (isTurnEnding) {
    // Kończąca się tura wciąż trzyma sesję: wysłanie, gdy ją puści.
    $.clock.after(0, () => void $.prompt.submit({ text: next.text, asUser: true }))
    return
  }
  await $.prompt.submit({ text: next.text, asUser: true })
}

async function stopSendAll($: EngineInterface) {
  await update($, draining, () => '')
}

// „Wyślij wszystkie”, jego potwierdzenie w tym samym miejscu albo „stop” działającej kolejki.
async function sendAllControls($: EngineInterface, e: PaneEvent, group: string, n: number) {
  const { Box, Button, Text } = $.ui.resolve(e)
  const active = await read($, draining)
  if (active) {
    return (
      <Box key="send-all-box" gap={1}>
        <Text dimColor>wysyłam @{active} po kolei…</Text>
        <Button key="send-all-stop" plain label="stop" onPress={() => stopSendAll($)} />
      </Box>
    )
  }
  if (n < 2) return null
  if (await read($, confirmAll)) {
    return (
      <Box key="send-all-box" gap={1}>
        <Text color="warning">
          Wysłać {n} {plural(n)} po kolei?
        </Text>
        <Button key="send-all-yes" label="Wyślij" variant="primary" onPress={() => startSendAll($, group)} />
        <Button key="send-all-no" label="Anuluj" onPress={() => update($, confirmAll, () => false)} />
      </Box>
    )
  }
  return (
    <Box key="send-all-box" gap={1}>
      <Text dimColor>»</Text>
      <Button key="send-all" plain dimColor label={`wyślij wszystkie (${n})`} onPress={() => update($, confirmAll, () => true)} />
    </Box>
  )
}

// Jednorazowe przeniesienie promptów z dawnego moda later (plik plugins/store/later_<rynek>.json),
// gdy ta część nie ma jeszcze własnych.
export async function migrateLater($: EngineInterface): Promise<void> {
  if ((await $.store.get(STORE_KEY)) !== undefined) return
  try {
    const dir = `${await configDir($)}/plugins/store`
    const old = (await $.fs.list(dir)).find(f => f.kind !== 'dir' && f.name.startsWith('later_') && f.name.endsWith('.json'))
    if (!old) return
    const data = JSON.parse(await $.fs.read(`${dir}/${old.name}`)) as Record<string, unknown>
    const groups = data.groups
    if (groups && typeof groups === 'object' && !Array.isArray(groups)) await $.store.set(STORE_KEY, groups)
  } catch {
    // Bez starych danych lista zaczyna się pusta.
  }
}

// Start sesji (po silniku): komenda, dane po dawnym modzie, licznik.
export async function laterStart($: EngineInterface) {
  await $.command.register({
    name: 'later',
    description: 'Notatnik promptów na później: panel z całą listą',
    argumentHint: '[prompt | list | all | run|use|rm <nr> | @grupa ...]',
  })
  await migrateLater($)
  await syncCount($)
  // Kolejka sprzed restartu albo przeładowania nie rusza sama.
  await update($, draining, () => '')
}

// Koniec tury: działająca kolejka wysyła następny prompt albo staje (limit, błąd, Escape).
export async function laterTurn($: EngineInterface, e: Ev<'turn.complete'>) {
  if (e.agentId !== undefined || !(await read($, draining))) return
  if (e.reason === 'answer') await sendNextQueued($, true)
  else await stopSendAll($)
}

// Wiersz w panelu bocznym: licznik, następny prompt, „zapisz na później”, „lista”, „wyślij wszystkie”.
export async function laterRow($: EngineInterface, e: PaneEvent, ctx: Ctx) {
  const kit = $.ui.resolve(e)
  const { Box, Button, Text } = kit
  const Svg = e.surface === 'desktop' && 'Svg' in kit ? kit.Svg : null
  const n = await read($, count)
  const head = await read($, first)
  const sendAll = await sendAllControls($, e, await projectGroup($), n)
  return (
    <Box key={BLOCK} flexDirection="column">
      <Box flexDirection="row" gap={1} alignItems="center">
        {Svg ? <Svg source={pencilSvg()} alt="na później" width={20} height={20} /> : <Text>✎</Text>}
        <Text>
          <Text bold>na później</Text>
          <Text color={n > 0 ? 'warning' : undefined} bold={n > 0}>
            {' '}
            · {n}
          </Text>
        </Text>
        <Box flexGrow={1} />
        <Button key="open-list" plain dimColor label="lista" onPress={() => openPane($)} />
      </Box>
      {n > 0 && (
        <Box flexDirection="row" gap={1}>
          <Text color="success">▸</Text>
          <Box flexShrink={1} minWidth={0}>
            <Button key="send-next" plain label={cut(head, Math.max(12, ctx.columns - 6))} onPress={() => sendFirst($)} />
          </Box>
        </Box>
      )}
      <Box flexDirection="row" flexWrap="wrap" columnGap={3} alignItems="center">
        <Box gap={1}>
          <Text dimColor>+</Text>
          <Button key="save-draft" plain dimColor label="zapisz na później" onPress={() => saveDraft($)} />
        </Box>
        {sendAll}
      </Box>
    </Box>
  )
}

// Zdarzenia tylko tej części: komenda /later i panel z całą listą.
export function laterHooks(on: On) {
  on('command.run', { command: 'later' }, async ($, e) => {
    const width = e.presentation?.columns ?? 80
    const now = await $.clock.now()
    const groups = await loadGroups($)

    let rest = e.args.trim()
    let group = await projectGroup($)
    const tag = rest.match(/^@(\S+)\s*/)
    if (tag) {
      group = tag[1]
      rest = rest.slice(tag[0].length)
    }

    if (rest === 'help' || rest === '?') return { text: HELP }

    if (rest === '' && !tag) {
      await openPane($)
      return { text: 'Panel „Na później” otwarty.' }
    }

    if (rest === 'list' || rest === '') {
      const notes = groups[group] ?? []
      if (notes.length === 0) return { text: `@${group}: pusto. Dodaj: /later <prompt>` }
      return { text: listGroup(group, notes, now, width) }
    }

    if (rest === 'all') {
      const names = Object.keys(groups)
      if (names.length === 0) return { text: 'Brak zapisanych promptów. Dodaj: /later <prompt>' }
      return { text: names.map(name => listGroup(name, groups[name], now, width)).join('\n\n') }
    }

    const action = rest.match(/^(run|use|rm)\s+(\d+)\s*$/)
    if (action) {
      const [, verb, raw] = action
      const notes = groups[group] ?? []
      const index = Number(raw) - 1
      const note = notes[index]
      if (!note) return { text: `@${group}: nie ma promptu nr ${raw} (jest ${notes.length}).` }
      groups[group] = notes.filter((_, i) => i !== index)
      await save($, groups)
      if (verb === 'rm') return { text: `Usunięto #${raw} z @${group}.` }
      if (verb === 'use') {
        await $.prompt.fill({ text: note.text, mode: 'replace' })
        return { text: `#${raw} z @${group} jest w polu promptu.` }
      }
      // Hak komendy trzyma turę: wysłanie, gdy ją puści.
      $.clock.after(0, () => void $.prompt.submit({ text: note.text, asUser: true }))
      return { text: `Wysyłam #${raw} z @${group}.` }
    }

    await addNote($, group, rest)
    const n = (await loadGroups($))[group]?.length ?? 0
    return { text: `Zapisano w @${group} jako #${n}. Razem: ${n} ${plural(n)}.` }
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Button, Input, Select, Text } = $.ui.resolve(e)
    const project = await projectGroup($)
    const groups = await read($, mirror)
    const group = (await read($, selected)) || project
    const pending = await read($, confirm)
    const isAddingGroup = await read($, addingGroup)
    const clearing = await read($, confirmClear)
    const total = Object.values(groups).reduce((sum, list) => sum + list.length, 0)
    const notes = groups[group] ?? []
    const now = await $.clock.now()
    const width = Math.max(16, (e.props.bodyColumns ?? 60) - 8)
    const names = [...new Set([project, group, ...Object.keys(groups)])]
    // Desktop pokazuje przyciski wiersza pod wskaźnikiem; terminal nie ma wskaźnika.
    const canHover = e.surface === 'desktop'
    const here = await currentChat($)
    const elsewhere = [...new Set(notes.map(note => note.chat).filter(chat => chat && chat !== here))] as string[]
    const titleOf = new Map(await Promise.all(elsewhere.map(async chat => [chat, await chatTitle($, chat)] as const)))
    const sendAll = await sendAllControls($, e, group, notes.length)

    const actions = (note: LaterNote, i: number) => {
      const id = String(note.at)
      const isConfirming = pending === id
      const place = !canHover
        ? { paddingLeft: 9 }
        : isConfirming
          ? { position: 'absolute' as const, right: 0, top: 0 }
          : { position: 'absolute' as const, right: 0, top: 0, display: 'none' as const, hover: { scope: `row-${id}`, display: 'flex' as const } }

      if (isConfirming) {
        return (
          <Box key={`acts-${id}`} gap={1} {...place}>
            <Text mono color="warning">
              Usunąć #{i + 1}?
            </Text>
            <Button
              key={`rmyes-${id}`}
              label="Usuń"
              variant="primary"
              onPress={async () => {
                await update($, confirm, () => '')
                await take($, group, note.at)
              }}
            />
            <Button key={`rmno-${id}`} label="Anuluj" onPress={() => update($, confirm, () => '')} />
          </Box>
        )
      }

      return (
        <Box key={`acts-${id}`} gap={1} {...place}>
          <Button
            key={`send-${id}`}
            label="Wyślij"
            variant="primary"
            onPress={async () => {
              const taken = await take($, group, note.at)
              if (taken) await $.prompt.submit({ text: taken.text, asUser: true })
            }}
          />
          <Button
            key={`edit-${id}`}
            label="Edytuj"
            onPress={async () => {
              const taken = await take($, group, note.at)
              if (taken) await $.prompt.fill({ text: taken.text, mode: 'replace' })
            }}
          />
          <Button key={`rm-${id}`} label="Usuń" dimColor onPress={() => update($, confirm, () => id)} />
        </Box>
      )
    }

    return (
      <Box flexDirection="column" gap={1}>
        <Box gap={2} alignItems="center">
          <Select
            key="group"
            value={group}
            options={names.map(name => ({ value: name, label: `@${name}` }))}
            onSelect={value => update($, selected, () => (value === project ? '' : value))}
          />
          <Text mono dimColor tabular>
            {notes.length} w kolejce
          </Text>
          <Box flexGrow={1} />
          {/* „wyczyść grupę” i „usuń wszystkie”: potwierdzenie w miejscu obu przycisków. */}
          {clearing ? (
            <Box key="clear-confirm" gap={1}>
              <Text mono color="warning">
                {clearing === 'group' ? `Usunąć ${notes.length} z @${group}?` : `Usunąć wszystkie ${total} ze wszystkich grup?`}
              </Text>
              <Button
                key="clear-yes"
                label="Usuń"
                variant="primary"
                onPress={async () => {
                  await update($, confirmClear, () => '')
                  if (clearing === 'group') {
                    const all = await loadGroups($)
                    delete all[group]
                    await save($, all)
                  } else {
                    await update($, selected, () => '')
                    await save($, {})
                  }
                }}
              />
              <Button key="clear-no" label="Anuluj" onPress={() => update($, confirmClear, () => '')} />
            </Box>
          ) : (
            <Box gap={2}>
              {notes.length > 0 && (
                <Button key="clear-group" plain dimColor label={`wyczyść @${group}`} onPress={() => update($, confirmClear, () => 'group' as const)} />
              )}
              {total > 0 && <Button key="clear" plain dimColor label="usuń wszystkie" onPress={() => update($, confirmClear, () => 'all' as const)} />}
            </Box>
          )}
          <Button key="add-group" label={isAddingGroup ? 'Anuluj' : '+ grupa'} plain dimColor onPress={() => update($, addingGroup, value => !value)} />
        </Box>

        {sendAll}

        {isAddingGroup && (
          <Input
            key="new-group"
            label="@"
            placeholder="nazwa nowej grupy, np. blog"
            submitLabel="utwórz"
            autoFocus
            onSubmit={async value => {
              const name = value.trim().replace(/^@/, '')
              if (!name) return
              await update($, selected, () => (name === project ? '' : name))
              await update($, addingGroup, () => false)
            }}
          />
        )}

        <Box flexDirection="column">
          {notes.length === 0 && (
            <Text mono dimColor>
              · pusto
            </Text>
          )}
          {notes.map((note, i) => {
            const id = String(note.at)
            const isNext = i === 0
            const label = note.chat ? chatLabel(titleOf.get(note.chat)) : ''
            const text = oneLine(note.text, width - 3 - label.length)
            return (
              <Box key={`row-${id}`} flexDirection="column" position="relative" hover={{ scope: `row-${id}` }}>
                <Box gap={2}>
                  <Text mono color={isNext ? 'success' : 'inactive'}>
                    {isNext ? '▸' : '·'}
                  </Text>
                  <Text mono dimColor tabular>
                    {age(now - note.at).padStart(3)}
                  </Text>
                  {note.chat && note.chat !== here ? (
                    <Button key={`open-${id}`} plain hover={{ scope: `row-${id}` }} onPress={() => openChat($, note.chat as string)}>
                      <Text mono wrap="truncate-end" dimColor={!isNext} hover={{ scope: `row-${id}`, dimColor: false }}>
                        {text}
                      </Text>
                      <Text mono color="success">
                        {'  '}↗
                      </Text>
                      <Text mono dimColor hover={{ scope: `row-${id}`, dimColor: false }}>
                        {fill(label, width - 3 - text.length)}
                      </Text>
                    </Button>
                  ) : (
                    <Text mono wrap="truncate-end" dimColor={!isNext} hover={{ scope: `row-${id}`, dimColor: false }}>
                      {fill(oneLine(note.text, width), width)}
                    </Text>
                  )}
                </Box>
                {actions(note, i)}
              </Box>
            )
          })}
        </Box>

        <Input key="new-note" label="›" placeholder={`nowy prompt do @${group}`} submitLabel="zapisz" autoFocus onSubmit={value => addNote($, group, value)} />
      </Box>
    )
  })
}
