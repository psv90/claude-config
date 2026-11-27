// Postęp zadania (dawny mod progres-bar): pasek z listy zadań Claude'a (TodoWrite, TaskCreate/TaskUpdate,
// update_plan aplikacji desktop) z robotem na wózku, etap X z Y, krok w toku i szacunek czasu;
// bez listy bieżąca czynność, liczba kroków i czas tury. Jego stan pracy (activity.isWorking)
// mówi też innym częściom panelu, czy Claude teraz pracuje.
import { atom, read, update } from 'claude-code'
import type { EngineInterface, On } from 'claude-code'

import type { Activity, Pace, Task } from '../types'
import { XMAS, gift, pixelHat, snow, tree } from './swieta'
import { NYE, confetti, midnightClock, partyHat, sparkler } from './sylwester'
import { EMPTY_SEGMENT, PLAN_TOOL, WRAP_TOOL, clock, cut, labelOf, type Ctx, type Ev, type NextOf, type PaneEvent, type Theme } from './lib'

const tasks = atom({ plugin: 'pasek-boczny', key: 'progresTasks' } as const, [])
const activity = atom({ plugin: 'pasek-boczny', key: 'progresActivity' } as const, { label: '', steps: 0, startedAt: null, isWorking: false } as Activity)
const NO_PACE: Pace = { startedAt: null, lastDoneAt: null, done: 0 }
const pace = atom({ plugin: 'pasek-boczny', key: 'progresPace' } as const, NO_PACE)

const BAR = 20
const LABEL_COLS = 4
// Pasek nie węższy niż 5 segmentów, także przy krótszej liście.
const MIN_CELLS = 5

export { labelOf }

// Nazwa kroku i bieżąca czynność przycięte do `max` znaków (z wielokropkiem); czynność ustępuje pierwsza.
export function fitLine(name: string, detail: string, max: number): { name: string; detail: string } {
  const room = Math.max(8, max)
  if (name.length >= room) return { name: cut(name, room), detail: '' }
  const left = room - name.length - 3
  return { name, detail: detail && left >= 6 ? cut(detail, left) : '' }
}
const EIGHTHS = ['', '▏', '▎', '▍', '▌', '▋', '▊', '▉']

const TASK_TOOLS = /^(TodoWrite|TaskCreate|TaskUpdate|mcp__ccd_turn__update_plan|mcp__ccd_turn__wrap_up)$/

const RULE =
  'Gdy zadanie ma co najmniej 3 kroki, na początku rozpisz je narzędziem listy zadań i aktualizuj status każdego kroku na bieżąco ' +
  '(in_progress przed rozpoczęciem, completed zaraz po skończeniu). Nazwy kroków pisz krótko, po polsku.'


// Lista po zmianie: TodoWrite podmienia całą, TaskCreate dokłada, TaskUpdate zmienia jedną.
export function applyTool(list: Task[], tool: string, input: Record<string, unknown>, result: unknown): Task[] {
  if (tool === 'TodoWrite') {
    const todos = (input.todos as { content: string; status: Task['status']; activeForm?: string }[] | undefined) ?? []
    return todos.map((t, i) => ({ id: `todo-${i}`, subject: t.content, active: t.activeForm ?? t.content, status: t.status }))
  }
  if (tool === PLAN_TOOL) return applyPlan(list, input)
  if (tool === WRAP_TOOL) return list.map(t => ({ ...t, status: 'completed' as const }))
  if (tool === 'TaskCreate') {
    const id = (result as { task?: { id?: string } } | undefined)?.task?.id
    if (!id) return list
    const subject = String(input.subject ?? '')
    return [...list, { id, subject, active: String(input.activeForm ?? subject), status: 'pending' }]
  }
  if (tool === 'TaskUpdate') {
    const id = String(input.taskId ?? '')
    const status = input.status as Task['status'] | 'deleted' | undefined
    if (status === 'deleted') return list.filter(t => t.id !== id)
    return list.map(t =>
      t.id === id
        ? {
            ...t,
            status: status ?? t.status,
            subject: input.subject ? String(input.subject) : t.subject,
            active: input.activeForm ? String(input.activeForm) : t.active,
          }
        : t,
    )
  }
  return list
}

// update_plan: `items` podmienia całą listę; `advance` kończy krok w toku i zaczyna
// następny oczekujący; `done` (numery od 1) kończy wskazane, `start` zaczyna jeden.
function applyPlan(list: Task[], input: Record<string, unknown>): Task[] {
  const items = input.items as { content?: string; status?: Task['status'] }[] | undefined
  if (Array.isArray(items)) {
    return items.map((t, i) => {
      const subject = String(t.content ?? '')
      return { id: `plan-${i}`, subject, active: subject, status: t.status ?? 'pending' }
    })
  }
  let next = list
  if (input.advance === true) {
    const cur = next.findIndex(t => t.status === 'in_progress')
    const after = next.findIndex((t, i) => i > cur && t.status === 'pending')
    next = next.map((t, i) =>
      i === cur ? { ...t, status: 'completed' as const } : i === after ? { ...t, status: 'in_progress' as const } : t,
    )
  }
  const done = Array.isArray(input.done) ? (input.done as number[]) : []
  if (done.length) next = next.map((t, i) => (done.includes(i + 1) ? { ...t, status: 'completed' as const } : t))
  if (typeof input.start === 'number') {
    const start = input.start - 1
    next = next.map((t, i) =>
      i === start ? { ...t, status: 'in_progress' as const } : t.status === 'in_progress' ? { ...t, status: 'pending' as const } : t,
    )
  }
  return next
}

// Pasek ładowania o szerokości `width` znaków, wypełniony w ułamku `ratio`.
export function bar(ratio: number, width = BAR): { filled: string; empty: string } {
  const eighths = Math.round(Math.min(1, Math.max(0, ratio)) * width * 8)
  const full = Math.floor(eighths / 8)
  const part = EIGHTHS[eighths % 8] ?? ''
  const filled = '█'.repeat(full) + part
  return { filled, empty: '░'.repeat(width - full - (part ? 1 : 0)) }
}

// Numer etapu: krok w toku, a bez niego pierwszy nieukończony.
export function stageOf(list: Task[]): number {
  const current = list.findIndex(t => t.status === 'in_progress')
  if (current >= 0) return current + 1
  const pending = list.findIndex(t => t.status !== 'completed')
  return pending >= 0 ? pending + 1 : list.length
}

// Tempo po zmianie listy: nowa lista zaczyna liczenie od nowa, a każdy przyrost
// ukończonych kroków zapisuje chwilę ukończenia.
export function nextPace(p: Pace, before: Task[], after: Task[], now: number): Pace {
  const done = after.filter(t => t.status === 'completed').length
  // Nowa lista: pierwsza w tym poleceniu albo nowe zadanie po ukończeniu poprzedniego.
  const wasFinished = before.length > 0 && before.every(t => t.status === 'completed')
  const isNewList = before.length === 0 || after.length === 0 || (wasFinished && done < after.length)
  if (isNewList) return after.length ? { startedAt: now, lastDoneAt: done ? now : null, done } : NO_PACE
  if (done > p.done) return { ...p, lastDoneAt: now, done }
  return { ...p, done }
}

// Szacowany czas do końca w ms: średni czas kroku razy kroki do zrobienia,
// minus to, co już upłynęło od ostatniego ukończenia. Bez ukończonego kroku
// nie ma z czego liczyć.
export function etaOf(p: Pace, total: number, now: number): number | null {
  if (p.startedAt === null || p.lastDoneAt === null || p.done === 0 || p.done >= total) return null
  const perStep = (p.lastDoneAt - p.startedAt) / p.done
  return Math.max(0, perStep * (total - p.done) - (now - p.lastDoneAt))
}

// Stan każdego segmentu: jeden segment na krok listy.
export function segmentsOf(list: Task[]): ('done' | 'current' | 'todo')[] {
  return list.map(t => (t.status === 'completed' ? 'done' : t.status === 'in_progress' ? 'current' : 'todo'))
}

// Pikselowy robocik Claude'a idący po kropkowanym torze do mety (desktop). Statyczny obraz rysowany
// klatkami (dwie na sekundę): przerysowanie panelu nie zrywa animacji, bo każda klatka to nowy obrazek.
// W pracy przebiera nóżkami i lekko podskakuje, na mecie skacze z rączkami w górze, czekając drzemie.
export const TRACK_W = 200
export const TRACK_H = 56
// Rozmiar w panelu (CSS px).
const TRACK_PX_W = 200
const TRACK_PX_H = 56
const ROBOT = { run: '#D97757', done: '#D97757', wait: '#D97757' } as const
type Look = keyof typeof ROBOT
const INK = '#1F1F1D'
const DOTS = '#55544F'
const PASSED = '#4EBA65'
// Piksel robocika (px w obrazku) i jego wymiary w pikselach: 13 × 9.
const U = 3
const BOT_W = 13 * U
const BOT_H = 9 * U
const GROUND = 52
const FLAG_X = 188
// Najdalej, dokąd dochodzi lewa krawędź robocika (tuż przed metą).
const RUN_TO = FLAG_X - BOT_W - 6

const px = (x: number, y: number, w: number, h: number, fill: string) =>
  `<rect x="${x * U}" y="${y * U}" width="${w * U}" height="${h * U}" fill="${fill}"/>`

// Robocik w siatce 13 × 9: tułów, rączki po bokach, oczy, cztery nóżki.
function clawd(look: Look, frame: number): string {
  const c = ROBOT[look]
  const step = frame % 2
  const isRun = look === 'run'
  // Nóżki: w pracy na zmianę para 1-3 i 2-4 uniesiona o piksel; na mecie i w drzemce wszystkie stoją.
  const legs = [2, 4, 8, 10]
    .map((x, i) => {
      const up = isRun && i % 2 === step ? 1 : 0
      return px(x, 6, 1, 3 - up, c)
    })
    .join('')
  // Rączki: na mecie uniesione nad głowę (machają), w innych stanach po bokach tułowia.
  const arms =
    look === 'done'
      ? px(0, step ? -1 : 0, 1, 2, c) + px(12, step ? 0 : -1, 1, 2, c)
      : px(0, 2, 1, 2, c) + px(12, 2, 1, 2, c)
  // Oczy: otwarte, w drzemce zamknięte (kreska), w pracy co kilka klatek mrugnięcie.
  const isClosed = look === 'wait' || (isRun && frame % 8 === 7)
  const eyes = isClosed ? px(3, 2, 1, 1, INK) + px(9, 2, 1, 1, INK) : px(3, 1, 1, 2, INK) + px(9, 1, 1, 2, INK)
  return px(1, 0, 11, 6, c) + arms + eyes + legs
}

// Cały tor: kropki (przebyte zielone), meta z flagą i robocik w miejscu odpowiadającym postępowi.
export function trackSvg(ratio: number, look: Look, frame: number, theme: Theme = 'zwykly'): string {
  if (theme === 'swieta') return xmasTrackSvg(ratio, look, frame)
  if (theme === 'sylwester') return nyeTrackSvg(ratio, look, frame)
  const r = Math.min(1, Math.max(0, ratio))
  const x = 2 + r * (RUN_TO - 2)
  // Podskok: w pracy co drugą klatkę o piksel, na mecie wysoki skok.
  const lift = look === 'run' ? (frame % 2) * U : look === 'done' ? (frame % 2) * 3 * U : 0
  const y = GROUND - 2 - BOT_H - lift
  const dots = Array.from({ length: Math.floor((FLAG_X - 4) / 6) + 1 }, (_, i) => {
    const dx = 4 + i * 6
    // Zielone kropki rosną z postępem aż do flagi (robocik staje przed metą, więc nie wyznacza końca).
    return `<circle cx="${dx}" cy="${GROUND + 1}" r="1.2" fill="${r > 0 && dx <= 4 + r * (FLAG_X - 4) ? PASSED : DOTS}"/>`
  }).join('')
  const flagTip = frame % 2 === 0 ? 'M0 0h12l-3 4.5L12 9H0z' : 'M0 0h12l-2 4.5L11 10H0z'
  const z =
    look === 'wait'
      ? `<text x="${(x + BOT_W + 2).toFixed(1)}" y="${frame % 2 === 0 ? y + 2 : y - 2}" font-family="system-ui,sans-serif" font-size="9" fill="#B9B7AE">z</text>`
      : ''
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${TRACK_W}" height="${TRACK_H}" viewBox="0 0 ${TRACK_W} ${TRACK_H}">` +
    dots +
    `<g transform="translate(${FLAG_X} 14)"><line x1="0" y1="0" x2="0" y2="${GROUND - 14}" stroke="#B9B7AE" stroke-width="1.5"/><path d="${flagTip}" fill="${PASSED}"/></g>` +
    `<g transform="translate(${x.toFixed(1)} ${y})"${look === 'wait' ? ' opacity=".65"' : ''}>${clawd(look, frame)}</g>` +
    `${z}</svg>`
  )
}

// Świąteczny tor: robocik w czapce Mikołaja ciągnie sanki z prezentem po śladach w śniegu do choinki.
// Na mecie prezent leży pod choinką, a choinka zapala wszystkie lampki. W tle pada śnieg.
const TREE_X = 182
const XMAS_FROM = 26
const XMAS_TO = TREE_X - 17 - BOT_W - 4
function xmasTrackSvg(ratio: number, look: Look, frame: number): string {
  const r = Math.min(1, Math.max(0, ratio))
  const isDone = look === 'done'
  const x = XMAS_FROM + r * (XMAS_TO - XMAS_FROM)
  const lift = look === 'run' ? (frame % 2) * U : isDone ? (frame % 2) * 3 * U : 0
  const y = GROUND - 2 - BOT_H - lift
  const tracks = Array.from({ length: Math.floor((TREE_X - 4) / 6) + 1 }, (_, i) => {
    const dx = 4 + i * 6
    return `<circle cx="${dx}" cy="${GROUND + 1}" r="1.2" fill="${r > 0 && dx <= 4 + r * (TREE_X - 4) ? XMAS.snow : DOTS}"/>`
  }).join('')
  // Sanki za robocikiem: płozy, skrzynia i prezent, sznurek do rączki; na mecie prezent jest już pod choinką.
  const sx = x - 22
  const sled =
    `<path d="M${sx} ${GROUND - 2} h18 q3 0 3 -3" stroke="${XMAS.gold}" stroke-width="1.4" fill="none" stroke-linecap="round"/>` +
    `<rect x="${sx + 1}" y="${GROUND - 8}" width="16" height="5" rx="1" fill="${XMAS.redDark}"/>` +
    (isDone ? '' : gift(sx + 4, GROUND - 17, 10, XMAS.green, XMAS.gold)) +
    `<line x1="${sx + 20}" y1="${GROUND - 6}" x2="${x + 1}" y2="${y + 3 * U}" stroke="#B9B7AE" stroke-width=".8"/>`
  const under = isDone ? gift(TREE_X - 22, GROUND - 9, 10, XMAS.green, XMAS.gold) : ''
  const z =
    look === 'wait'
      ? `<text x="${(x + BOT_W + 2).toFixed(1)}" y="${frame % 2 === 0 ? y + 2 : y - 2}" font-family="system-ui,sans-serif" font-size="9" fill="#B9B7AE">z</text>`
      : ''
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${TRACK_W}" height="${TRACK_H}" viewBox="0 0 ${TRACK_W} ${TRACK_H}">` +
    snow(TRACK_W, GROUND - 4, frame, 10) +
    tracks +
    tree(TREE_X, GROUND, frame, isDone) +
    under +
    sled +
    `<g transform="translate(${x.toFixed(1)} ${y})"${look === 'wait' ? ' opacity=".65"' : ''}>${clawd(look, frame)}${pixelHat(U, 'santa')}</g>` +
    `${z}</svg>`
  )
}

// Sylwestrowy tor: robocik w imprezowej czapeczce biegnie z zimnymi ogniami po złotej ścieżce
// do zegara, którego wskazówki z postępem zbliżają się do północy; na mecie wybuchają fajerwerki.
const CLOCK_X = 184
const NYE_TO = CLOCK_X - 11 - BOT_W - 6
function nyeTrackSvg(ratio: number, look: Look, frame: number): string {
  const r = Math.min(1, Math.max(0, ratio))
  const isDone = look === 'done'
  const x = 2 + r * (NYE_TO - 2)
  const lift = look === 'run' ? (frame % 2) * U : isDone ? (frame % 2) * 3 * U : 0
  const y = GROUND - 2 - BOT_H - lift
  const path = Array.from({ length: Math.floor((CLOCK_X - 4) / 6) + 1 }, (_, i) => {
    const dx = 4 + i * 6
    return `<circle cx="${dx}" cy="${GROUND + 1}" r="1.2" fill="${r > 0 && dx <= 4 + r * (CLOCK_X - 4) ? NYE.gold : DOTS}"/>`
  }).join('')
  const z =
    look === 'wait'
      ? `<text x="${(x + BOT_W + 2).toFixed(1)}" y="${frame % 2 === 0 ? y + 2 : y - 2}" font-family="system-ui,sans-serif" font-size="9" fill="#B9B7AE">z</text>`
      : ''
  // Zimne ognie w prawej rączce (w pracy i na mecie).
  const fire = look === 'run' || isDone ? sparkler(x + BOT_W + 4, y + 2 * U, frame) : ''
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${TRACK_W}" height="${TRACK_H}" viewBox="0 0 ${TRACK_W} ${TRACK_H}">` +
    confetti(TRACK_W, GROUND - 4, frame, 12) +
    path +
    midnightClock(CLOCK_X, GROUND, r, frame, isDone) +
    `<g transform="translate(${x.toFixed(1)} ${y})"${look === 'wait' ? ' opacity=".65"' : ''}>${clawd(look, frame)}${partyHat(U)}</g>` +
    fire +
    `${z}</svg>`
  )
}

// Czy Claude teraz pracuje (od początku tury do jej końca).
export async function isWorkingNow($: EngineInterface): Promise<boolean> {
  return (await read($, activity)).isWorking
}

// Start sesji (po silniku): czas tury i klatki robota dwa razy na sekundę, tylko gdy Claude pracuje.
export function progresStart($: EngineInterface) {
  $.clock.every(500, () => {
    void (async () => {
      if ((await read($, activity)).isWorking) $.ui.invalidate('ui.render')
    })()
  })
}

// Sekcja promptu systemowego: prośba o listę zadań przy pracy z 3+ krokami, żeby postęp miał z czego liczyć.
export const PROGRES_SECTION = { id: 'pasek-boczny:lista-zadan', text: RULE, scope: 'session' as const }

// Nowa wiadomość od człowieka: lista i tempo od zera.
export async function progresSubmit($: EngineInterface, e: Ev<'prompt.submit'>) {
  if (e.turnId) return
  await update($, tasks, () => [])
  await update($, pace, () => NO_PACE)
}

// Narzędzie Claude'a: bieżąca czynność, a po narzędziu listy zadań nowa lista i tempo. Woła `next`.
export async function progresTool($: EngineInterface, e: Ev<'tool.call'>, next: NextOf<'tool.call'>) {
  if (e.agentId) return next(e)
  const input = e as unknown as Record<string, unknown>
  const tool = String(e.tool)
  const label = labelOf(tool, input)
  await update($, activity, a => ({ ...a, label, steps: a.steps + 1 }))
  const result = await next(e)
  if (TASK_TOOLS.test(tool) && !('deny' in result && result.deny)) {
    const value = 'result' in result ? result.result : undefined
    const now = await $.clock.now()
    let before: Task[] = []
    let after: Task[] = []
    await update($, tasks, list => {
      before = list
      after = applyTool(list, tool, input, value)
      return after
    })
    await update($, pace, p => nextPace(p, before, after, now))
  }
  return result
}

// Koniec tury Claude'a: praca stoi.
export async function progresTurn($: EngineInterface, e: Ev<'turn.complete'>) {
  if (!e.agentId) await update($, activity, a => ({ ...a, label: '', isWorking: false }))
}

export function progresHooks(on: On) {
  on('turn.start', async ($, e, next) => {
    const now = await $.clock.now()
    await update($, activity, () => ({ label: 'myśli', steps: 0, startedAt: now, isWorking: true }))
    return next(e)
  })
}

// Wiersz postępu albo null, gdy nie ma czego pokazać.
export async function progresRow($: EngineInterface, e: PaneEvent, ctx: Ctx) {
  const list = await read($, tasks)
  const a = await read($, activity)
  if (!a.isWorking && list.length === 0) return null

  const kit = $.ui.resolve(e)
  const { Box, Text } = kit
  // Obrazki tylko na desktopie (terminal ma kropki i segmenty).
  const Svg = e.surface === 'desktop' && 'Svg' in kit ? kit.Svg : null
  const now = await $.clock.now()
  const frame = Math.floor(now / 500)
  const time = a.startedAt !== null && a.isWorking ? clock(now - a.startedAt) : ''

  if (list.length === 0) {
    return (
      <Box key="progres" flexDirection="row" columnGap={2}>
        <Box flexGrow={1} flexShrink={1} minWidth={0}>
          <Text dimColor wrap="truncate-end">
            ▸ {cut(a.label || 'pracuje', ctx.columns - 16)}
          </Text>
        </Box>
        <Text dimColor>
          krok {a.steps}  {time}
        </Text>
      </Box>
    )
  }

  const done = list.filter(t => t.status === 'completed').length
  const current = list.find(t => t.status === 'in_progress')
  const isFinished = done === list.length
  const name = isFinished ? 'gotowe' : current ? current.active : a.isWorking ? a.label : 'wstrzymane'
  // Szacunek pokazuje się dopiero po pierwszym ukończonym kroku i tylko w trakcie pracy.
  const eta = a.isWorking ? etaOf(await read($, pace), list.length, now) : null
  const width = String(list.length).length
  const kinds = segmentsOf(list)
  const segments = (
    <Text>
      <Text color="success">{'▰'.repeat(kinds.filter(k => k === 'done').length)}</Text>
      <Text color="success" dimColor>
        {'▰'.repeat(kinds.filter(k => k === 'current').length)}
      </Text>
      <Text color={EMPTY_SEGMENT}>{'▰'.repeat(kinds.filter(k => k === 'todo').length)}</Text>
    </Text>
  )
  // Pierwszy wiersz: czas pracy, tor z robotem (albo segmenty), etap i szacunek. Pod nim krok w toku.
  const fitted = fitLine(name, current && a.isWorking && a.label && a.label !== name ? a.label : '', ctx.columns - 2)
  return (
    <Box key="progres" flexDirection="column">
      <Box flexDirection="row" flexWrap="wrap" columnGap={3} alignItems="center">
        <Text>
          <Text dimColor>praca </Text>
          {time ? <Text bold>{time}</Text> : <Text dimColor>--:--</Text>}
        </Text>
        <Box flexDirection="row" flexShrink={0} alignItems="center">
          {Svg ? (
            <Svg
              source={trackSvg(done / list.length, isFinished ? 'done' : a.isWorking ? 'run' : 'wait', frame, ctx.theme)}
              alt={`krok ${isFinished ? list.length : stageOf(list)} z ${list.length}`}
              width={TRACK_PX_W}
              height={TRACK_PX_H}
            />
          ) : (
            <Box flexDirection="row">
              <Box width={LABEL_COLS} flexShrink={0}>
                <Text dimColor>krok</Text>
              </Box>
              <Text>
                {segments}
                {list.length < MIN_CELLS ? ' '.repeat(MIN_CELLS - list.length) : ''}
              </Text>
            </Box>
          )}
          <Text>
            <Text bold> {String(isFinished ? list.length : stageOf(list)).padStart(width)}</Text>
            <Text dimColor>/{list.length}</Text>
          </Text>
        </Box>
        {eta !== null ? <Text dimColor>{eta < 1000 ? 'zaraz' : `~${clock(eta)}`}</Text> : null}
      </Box>
      <Text wrap="truncate-end">
        {isFinished ? <Text color="success">✓ </Text> : null}
        {fitted.name}
        <Text dimColor>{fitted.detail ? ` · ${fitted.detail}` : ''}</Text>
      </Text>
    </Box>
  )
}
