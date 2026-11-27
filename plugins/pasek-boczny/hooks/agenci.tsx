// Agenci sesji (dawny mod agenci): subagenci, teammates i agenci innych modów. Na desktopie ekipa
// robotów (pracujący pomarańczowy podskakuje, skończony zielony się uśmiecha, przerwany czerwony
// ma krzyżyki), obok wiersz na agenta: typ, zadanie, czynność, czas. Gdy nikt nie pracuje: jeden
// wiersz z liczbą skończonych i ostatnim z nich. Lista z $.agent.list(), odświeżana co sekundę
// tylko wtedy, gdy ktoś pracuje; start budzi ją hook agent.spawn.
import { atom, read, update } from 'claude-code'
import type { EngineInterface, On } from 'claude-code'

import type { AgentRow } from '../types'
import { clock, cut, labelOf, type Ctx, type Ev, type PaneEvent, type Theme } from './lib'
import { XMAS, gift, pixelHat, snow } from './swieta'
import { NYE, confetti, firework, partyHat, smallGlass } from './sylwester'

export { labelOf }

const rows = atom({ plugin: 'pasek-boczny', key: 'agenciRows' } as const, [])

const TYPE_COLS = 16
const MAX_ROWS = 4
const ENDED = new Set<AgentRow['status']>(['completed', 'failed', 'killed'])

type Info = { id: string; type: string; description: string; status: AgentRow['status'] }

// Nowa lista wierszy: znane zachowują start i czynność, nowe dostają `now`,
// skończone dostają chwilę końca i zostają na liście.
export function merge(prev: AgentRow[], list: Info[], now: number): AgentRow[] {
  const byId = new Map(prev.map(r => [r.id, r]))
  const seen = new Set<string>()
  const out: AgentRow[] = []
  for (const a of list) {
    seen.add(a.id)
    const old = byId.get(a.id)
    const isEnded = ENDED.has(a.status)
    // Agent skończony, zanim go zobaczyliśmy (np. sprzed wznowienia sesji): pomijamy.
    if (!old && isEnded) continue
    out.push({
      id: a.id,
      type: a.type,
      description: a.description,
      status: a.status,
      startedAt: old?.startedAt ?? now,
      endedAt: isEnded ? (old?.endedAt ?? now) : null,
      label: isEnded ? '' : (old?.label ?? ''),
    })
  }
  // Agent, którego silnik już wyrzucił z listy: zostaje jako skończony.
  for (const r of prev) {
    if (seen.has(r.id)) continue
    out.push(r.endedAt !== null ? r : { ...r, status: 'completed', endedAt: now, label: '' })
  }
  return out
}

// Co pokazać: pracujący pierwsi, potem ostatnio skończeni; `rest` to ci, co się nie zmieścili.
export function pick(list: AgentRow[], max = MAX_ROWS): { shown: AgentRow[]; rest: number; working: number } {
  const working = list.filter(r => r.endedAt === null)
  const ended = list.filter(r => r.endedAt !== null).sort((a, b) => (b.endedAt ?? 0) - (a.endedAt ?? 0))
  const shown = [...working, ...ended].slice(0, max)
  return { shown, rest: list.length - shown.length, working: working.length }
}

const same = (a: AgentRow[], b: AgentRow[]) => JSON.stringify(a) === JSON.stringify(b)

// Robot w kolorze stanu. Kolory średnie, czytelne na jasnym i ciemnym tle.
const COLORS = { run: '#D97757', done: '#1D9E75', fail: '#E24B4A', wait: '#888780' } as const
type Look = keyof typeof COLORS

export function lookOf(r: AgentRow): Look {
  if (r.endedAt !== null) return r.status === 'completed' ? 'done' : 'fail'
  return r.status === 'running' || r.status === 'pending' ? 'run' : 'wait'
}

// Agent jako pikselowy robocik Claude'a przy biurku z monitorem (jak robocik na torze postępu).
// Kolor robocika i obraz na ekranie mówią o stanie: pracuje (pomarańczowy, stuka w klawiaturę,
// po ekranie przewijają się linijki), skończył (zielony, rączki w górze, ptaszek), błąd (czerwony,
// krzyżyk na ekranie), czeka (szary, drzemie przy ciemnym ekranie).
const ROBOT_W = 52
const ROBOT_H = 42
const ROBOTS = 4
const U = 2
const DESK_Y = 38
const SCREEN = { run: '#1F2A24', done: '#1D9E75', fail: '#E24B4A', wait: '#2A2A28' } as const

const px = (x: number, y: number, w: number, h: number, fill: string) =>
  `<rect x="${x * U}" y="${y * U}" width="${w * U}" height="${h * U}" fill="${fill}"/>`

// Robocik 13 × 8 pikseli siedzący bokiem do monitora (patrzy w prawo).
function clawdAtDesk(look: Look, frame: number): string {
  const c = COLORS[look]
  const ink = '#1F1F1D'
  const step = frame % 2
  // Rączki: przy pracy prawa stuka w klawiaturę (góra-dół), po skończeniu obie w górze.
  const arms =
    look === 'done'
      ? px(0, step ? -2 : -1, 1, 2, c) + px(12, step ? -1 : -2, 1, 2, c)
      : px(0, 2, 1, 2, c) + px(12, look === 'run' ? 3 + step : 3, 2, 1, c)
  const isClosed = look === 'wait' || look === 'fail' || (look === 'run' && frame % 4 === 3)
  const eyes = isClosed ? px(6, 2, 1, 1, ink) + px(10, 2, 1, 1, ink) : px(6, 1, 1, 2, ink) + px(10, 1, 1, 2, ink)
  const legs = [2, 4, 8, 10].map(x => px(x, 6, 1, 2, c)).join('')
  return px(1, 0, 11, 6, c) + arms + eyes + legs
}

// Monitor na nóżce: obraz zależy od stanu, przy pracy linijki kodu przesuwają się w górę.
function monitor(look: Look, frame: number): string {
  const x = 32
  const y = 12
  let screen = ''
  if (look === 'run') {
    const lines = [10, 6, 12, 8, 5]
    screen = lines
      .map((w, k) => {
        const ly = 3 + ((k * 3 + 15 - (frame % 5) * 3) % 15)
        return ly < 15 ? `<rect x="${x + 2}" y="${y + ly}" width="${w}" height="1.6" fill="${k % 2 ? '#7FD69A' : '#E8E6DF'}"/>` : ''
      })
      .join('')
  } else if (look === 'done') {
    screen = `<path d="M${x + 4} ${y + 9}l3 3 6-6" stroke="#FFFFFF" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`
  } else if (look === 'fail') {
    screen = `<path d="M${x + 5} ${y + 5}l6 6m0-6l-6 6" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round"/>`
  }
  return (
    `<rect x="${x}" y="${y}" width="18" height="18" rx="2" fill="#3D3D3A"/>` +
    `<rect x="${x + 1}" y="${y + 1}" width="16" height="16" rx="1" fill="${SCREEN[look]}"/>${screen}` +
    `<rect x="${x + 8}" y="${y + 18}" width="2" height="${DESK_Y - y - 18}" fill="#55544F"/>`
  )
}

// Warsztat elfów (motyw świąteczny). Zamiast monitora stół z prezentem: przy pracy elf pakuje go
// klatka po klatce (pudełko, wstążka w pionie, w poziomie, kokarda), skończony podnosi gotowy prezent
// i sypią się złote iskierki, przy błędzie pudełko otwiera się z wyskakującą sprężyną, a czekający
// elf drzemie nad niezapakowanym pudełkiem. Robocik ma szpiczaste uszy i zieloną czapkę z dzwoneczkiem.
function elfDesk(look: Look, frame: number): string {
  const c = COLORS[look]
  const ears = px(-1, 0, 1, 2, c) + px(13, 0, 1, 2, c)
  const bot = `<g transform="translate(2 ${DESK_Y - 16})">${clawdAtDesk(look, frame)}${ears}${pixelHat(U, 'elf')}` +
    (look === 'done' ? gift(7, -21, 12, XMAS.red, XMAS.gold) : '') + `</g>`
  const gx = 31
  const gy = DESK_Y - 11
  let bench = ''
  if (look === 'run') {
    const stage = frame % 4
    bench =
      `<rect x="${gx}" y="${gy}" width="14" height="11" rx="1" fill="${XMAS.red}"/>` +
      (stage >= 1 ? `<rect x="${gx + 6}" y="${gy}" width="2" height="11" fill="${XMAS.gold}"/>` : '') +
      (stage >= 2 ? `<rect x="${gx}" y="${gy + 4.5}" width="14" height="2" fill="${XMAS.gold}"/>` : '') +
      (stage >= 3 ? `<path d="M${gx + 7} ${gy} q-4 -4 -5 -.5z M${gx + 7} ${gy} q4 -4 5 -.5z" fill="${XMAS.gold}"/>` +
        `<path d="M${gx + 16} ${gy - 6} l.8 1.8 1.8.4 -1.4 1.2 .4 1.8 -1.6 -1 -1.6 1 .4 -1.8 -1.4 -1.2 1.8 -.4z" fill="${XMAS.gold}"/>` : '') +
      // Rolka papieru obok pudełka, kurcząca się z każdą klatką pakowania.
      `<rect x="${gx + 16}" y="${DESK_Y - 4 + stage * 0.5}" width="4" height="${4 - stage * 0.5}" rx="1" fill="${XMAS.green}"/>`
  } else if (look === 'done') {
    const twinkle = [[34, 10], [44, 4], [40, 18]]
      .map(([x, y], i) => ((frame + i) % 2 ? `<circle cx="${x}" cy="${y}" r="1.2" fill="${XMAS.gold}"/>` : `<path d="M${x! - 2} ${y} h4 M${x} ${y! - 2} v4" stroke="${XMAS.gold}" stroke-width=".9"/>`))
      .join('')
    bench = twinkle + `<rect x="${gx + 2}" y="${DESK_Y - 2}" width="5" height="2" fill="${XMAS.green}" transform="rotate(-12 ${gx + 4} ${DESK_Y})"/>`
  } else if (look === 'fail') {
    const boing = frame % 2 ? 0 : -2
    bench =
      `<rect x="${gx}" y="${gy + 3}" width="14" height="8" rx="1" fill="${XMAS.green}"/>` +
      `<rect x="${gx - 4}" y="${gy - 2}" width="10" height="3" rx="1" fill="${XMAS.green}" transform="rotate(-35 ${gx} ${gy})"/>` +
      `<path d="M${gx + 7} ${gy + 3} l-2.5 -2 5 -2 -5 -2 5 -2 -2.5 -2" stroke="${XMAS.snow}" stroke-width="1" fill="none" transform="translate(0 ${boing})"/>` +
      `<circle cx="${gx + 7}" cy="${gy - 9 + boing}" r="2" fill="${XMAS.red}"/>`
  } else {
    bench =
      `<rect x="${gx}" y="${gy}" width="14" height="11" rx="1" fill="#8F8D86"/>` +
      `<text x="${16}" y="${(frame % 2 ? 12 : 9)}" font-family="system-ui,sans-serif" font-size="8" fill="#B9B7AE">z</text>`
  }
  return (
    `<rect x="0" y="${DESK_Y}" width="${ROBOT_W - 2}" height="3" rx="1" fill="#8A5A34"/>` +
    `<rect x="3" y="${DESK_Y + 3}" width="2" height="1" fill="#6B4426"/><rect x="${ROBOT_W - 7}" y="${DESK_Y + 3}" width="2" height="1" fill="#6B4426"/>` +
    bench +
    bot
  )
}

// Impreza sylwestrowa: robocik w imprezowej czapeczce przy stoliku z monitorem. Przy pracy na ekranie
// wybuchają fajerwerki, skończony wznosi toast kieliszkiem (bąbelki, „2027” na ekranie), przy błędzie
// kieliszek leży przewrócony w kałuży szampana, a czekający drzemie przy ekranie z zegarem.
function partyDesk(look: Look, frame: number): string {
  const raised = look === 'done'
  const bot =
    `<g transform="translate(2 ${DESK_Y - 16})">${clawdAtDesk(look, frame)}${partyHat(U)}` +
    (raised ? smallGlass(24, -12 - (frame % 2), 1) + `<circle cx="27" cy="${-15 - (frame % 3)}" r=".7" fill="${NYE.bubble}"/>` : '') +
    `</g>`
  const x = 32
  const y = 12
  let screen = ''
  if (look === 'run') {
    const colors = ['#E05A8A', '#4FB8E8', NYE.gold]
    screen =
      firework(x + 6, y + 6, (frame % 4) as 0 | 1 | 2 | 3, colors[frame % 3]!, 5) +
      firework(x + 12, y + 10, ((frame + 2) % 4) as 0 | 1 | 2 | 3, colors[(frame + 1) % 3]!, 4)
  } else if (look === 'done') {
    screen = `<text x="${x + 9}" y="${y + 11}" font-family="system-ui,sans-serif" font-size="6" font-weight="700" text-anchor="middle" fill="${NYE.gold}">2027</text>`
  } else if (look === 'fail') {
    screen = `<path d="M${x + 5} ${y + 5}l6 6m0-6l-6 6" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round"/>`
  } else {
    screen = `<circle cx="${x + 9}" cy="${y + 9}" r="5" fill="none" stroke="#6B6A65" stroke-width="1"/><path d="M${x + 9} ${y + 9} v-3.5 M${x + 9} ${y + 9} h2.5" stroke="#8F8D86" stroke-width=".9"/>`
  }
  const spill = look === 'fail' ? smallGlass(24, DESK_Y - 10, 0, true) : ''
  return (
    `<rect x="0" y="${DESK_Y}" width="${ROBOT_W - 2}" height="3" rx="1" fill="${NYE.black}" stroke="${NYE.gold}" stroke-width=".5"/>` +
    `<rect x="${x}" y="${y}" width="18" height="18" rx="2" fill="#3D3D3A"/>` +
    `<rect x="${x + 1}" y="${y + 1}" width="16" height="16" rx="1" fill="${look === 'fail' ? '#7A2230' : NYE.black}"/>${screen}` +
    `<rect x="${x + 8}" y="${y + 18}" width="2" height="${DESK_Y - y - 18}" fill="${NYE.silver}"/>` +
    spill +
    bot +
    (look === 'wait' ? `<text x="${16}" y="${(frame % 2 ? 12 : 9)}" font-family="system-ui,sans-serif" font-size="8" fill="#B9B7AE">z</text>` : '')
  )
}

function desk(look: Look, x: number, frame: number, theme: Theme = 'zwykly'): string {
  let inner: string
  if (theme === 'swieta') inner = elfDesk(look, frame)
  else if (theme === 'sylwester') inner = partyDesk(look, frame)
  else {
    const bot = `<g transform="translate(2 ${DESK_Y - 16})">${clawdAtDesk(look, frame)}</g>`
    inner =
      `<rect x="0" y="${DESK_Y}" width="${ROBOT_W - 2}" height="3" rx="1" fill="#6B6A65"/>` +
      `<rect x="24" y="${DESK_Y - 3}" width="8" height="2" rx=".5" fill="#8F8D86"/>` +
      monitor(look, frame) +
      bot
  }
  return `<g transform="translate(${x} 0)"${look === 'wait' ? ' opacity=".7"' : ''}>${inner}</g>`
}

// Ekipa przy biurkach: do 4, przy większej liczbie 3 biurka i „+N”; w motywach śnieg albo konfetti w tle.
export function crewSvg(list: AgentRow[], frame: number, theme: Theme = 'zwykly'): string {
  const many = list.length > ROBOTS
  const drawn = list.slice(0, many ? ROBOTS - 1 : ROBOTS)
  const w = ROBOTS * ROBOT_W
  const backdrop = theme === 'swieta' ? snow(w, DESK_Y, frame, 10) : theme === 'sylwester' ? confetti(w, DESK_Y, frame, 12) : ''
  const body = drawn.map((r, i) => desk(lookOf(r), i * ROBOT_W, frame + i, theme)).join('')
  const more = many
    ? `<text x="${drawn.length * ROBOT_W + 8}" y="28" font-family="system-ui,sans-serif" font-size="14" font-weight="600" fill="#888780">+${list.length - drawn.length}</text>`
    : ''
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${ROBOT_H}" viewBox="0 0 ${w} ${ROBOT_H}">${backdrop}${body}${more}</svg>`
}

const SPIN = ['◐', '◓', '◑', '◒']

// Odświeża listę; stan zapisuje tylko przy zmianie.
async function refresh($: EngineInterface): Promise<void> {
  const list = await $.agent.list().catch(() => [] as Info[])
  const now = await $.clock.now()
  const before = await read($, rows)
  const after = merge(before, list, now)
  if (!same(before, after)) await update($, rows, () => after)
}

// Start sesji (po silniku): lista agentów, a co sekundę lista, czas i klatka robotów, gdy ktoś pracuje.
export async function agenciStart($: EngineInterface) {
  await refresh($)
  $.clock.every(1000, () => {
    void (async () => {
      if (!(await read($, rows)).some(r => r.endedAt === null)) return
      await refresh($)
      $.ui.invalidate('ui.render')
    })()
  })
}

// Narzędzie agenta: jego bieżąca czynność. Błąd panelu nigdy nie zatrzymuje narzędzia.
export async function agenciTool($: EngineInterface, e: Ev<'tool.call'>) {
  const id = e.agentId
  if (!id) return
  const label = labelOf(String(e.tool), e as unknown as Record<string, unknown>)
  await (async () => {
    const list = await read($, rows)
    if (list.some(r => r.id === id && r.label !== label)) {
      await update($, rows, l => l.map(r => (r.id === id ? { ...r, label } : r)))
    }
  })().catch(() => undefined)
}

export function agenciHooks(on: On) {
  on('agent.spawn', async ($, e, next) => {
    const result = await next(e)
    await refresh($).catch(() => undefined)
    return result
  })
}

// Wiersz agentów albo null, gdy w sesji nie było żadnego.
export async function agenciRow($: EngineInterface, e: PaneEvent, ctx: Ctx) {
  const list = await read($, rows)
  if (list.length === 0) return null

  const kit = $.ui.resolve(e)
  const { Box, Text } = kit
  // Obrazki tylko na desktopie (terminal ma kropki i segmenty).
  const Svg = e.surface === 'desktop' && 'Svg' in kit ? kit.Svg : null
  const now = await $.clock.now()
  const frame = Math.floor(now / 1000)
  const { shown, rest, working } = pick(list)
  // Miejsce na opis w wierszu agenta: kolumna typu, czas i odstępy.
  const room = ctx.columns - TYPE_COLS - 6 - 2 * 3

  const lead = Svg ? (
    <Svg
      source={crewSvg(pick(list, list.length).shown, frame, ctx.theme)}
      alt={`agenci: ${working} pracuje, ${list.length - working} skończonych`}
      width={ROBOTS * ROBOT_W}
      height={ROBOT_H}
    />
  ) : (
    <Text>
      <Text dimColor>agenci </Text>
      <Text bold>{String(working)}</Text>
    </Text>
  )

  const mark = (r: AgentRow) => {
    const look = lookOf(r)
    if (look === 'done') return <Text color="success">✓ </Text>
    if (look === 'fail') return <Text color="error">✗ </Text>
    if (look === 'wait') return <Text dimColor>● </Text>
    return <Text color="claude">{Svg ? '●' : SPIN[frame % SPIN.length]} </Text>
  }

  // Nikt nie pracuje: roboty i jeden wiersz z podsumowaniem.
  if (working === 0) {
    const last = shown[0]!
    const failed = list.filter(r => lookOf(r) === 'fail').length
    const head = `${list.length} ${list.length === 1 ? 'skończony' : 'skończonych'}${failed ? `, ${failed} z błędem` : ''}`
    return (
      <Box key="agenci" flexDirection="row" flexWrap="wrap" columnGap={3} alignItems="center">
        {lead}
        <Text wrap="truncate-end">
          <Text>{head}</Text>
          <Text dimColor> · ostatni </Text>
          {mark(last)}
          <Text dimColor>{cut(last.description || last.type, room)}</Text>
          <Text dimColor> {clock((last.endedAt ?? now) - last.startedAt)}</Text>
        </Text>
      </Box>
    )
  }

  const row = (r: AgentRow) => {
    const isEnded = r.endedAt !== null
    const time = clock((r.endedAt ?? now) - r.startedAt)
    const task = r.description || r.type
    const detail = isEnded ? (r.status === 'completed' ? 'gotowe' : r.status === 'killed' ? 'zatrzymany' : 'błąd') : r.status === 'idle' ? 'czeka' : r.label
    const taskText = cut(task, room)
    const detailText = detail ? cut(detail, room - taskText.length - 3) : ''
    return (
      <Box key={r.id} flexDirection="row" columnGap={2}>
        <Box width={TYPE_COLS} flexShrink={0}>
          <Text>
            {mark(r)}
            <Text dimColor>{cut(r.type, TYPE_COLS - 2)}</Text>
          </Text>
        </Box>
        <Box flexGrow={1} flexShrink={1} minWidth={0}>
          <Text wrap="truncate-end">
            <Text dimColor={isEnded}>{taskText}</Text>
            <Text dimColor>{detailText ? ` · ${detailText}` : ''}</Text>
          </Text>
        </Box>
        <Box flexShrink={0}>
          <Text bold={!isEnded} dimColor={isEnded}>
            {time}
          </Text>
        </Box>
      </Box>
    )
  }

  // W trakcie pracy: roboty nad listą agentów (w wąskim panelu lista dostaje całą szerokość).
  return (
    <Box key="agenci" flexDirection="column">
      {lead}
      {shown.map(row)}
      {rest > 0 ? <Text dimColor>+{rest} wcześniej</Text> : null}
    </Box>
  )
}