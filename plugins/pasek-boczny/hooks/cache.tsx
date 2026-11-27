// Cache i limity (dawny mod cache-bar): czas życia cache promptu, kontekst i limity planu.
// Dwie linie: cache i ctx, pod nimi limity 5h i 7d.
import { atom, read, update } from 'claude-code'
import type { EngineInterface, On, PluginOptions, SessionContextUsage, SessionRateLimit } from 'claude-code'

import type { Limit, Usage } from '../types'
import { EMPTY_SEGMENT, type Ctx, type Ev, type PaneEvent, type Theme } from './lib'
import { baubleSvg, snowmanSvg } from './swieta'
import { champagneSvg, launchSvg } from './sylwester'

const lastReplyAt = atom({ plugin: 'pasek-boczny', key: 'cacheLastReplyAt' } as const, null)
const usage = atom({ plugin: 'pasek-boczny', key: 'cacheUsage' } as const, null)

const LABEL_COLS = 4
// Szerokość pierwszej kolumny obu linii (cache, 5h z czasem resetu): ctx stoi nad 7d.
const FIRST_COLS = 24
// Pięć segmentów po 20%: pełny ▰ w kolorze progu, połówka ▰ przygaszona (co 10%), pusty szary.
const BAR_CELLS = 5

const toUsage = (context: SessionContextUsage, rateLimits: SessionRateLimit[]): Usage => ({
  contextPercent: context.percent ?? null,
  contextTokens: context.tokens ?? null,
  contextWindow: context.window ?? null,
  limits: rateLimits.map(({ kind, percentUsed, resetsAt }) => ({ kind, percentUsed, resetsAt })),
})

// Progi: do 50% zielony, od 50% żółty, od 80% czerwony.
export const colorFor = (percent: number) => (percent >= 80 ? 'error' : percent >= 50 ? 'warning' : 'success')

// Tokeny w tysiącach: 124000 -> „124k”, 1000000 -> „1M”.
export const kTokens = (n: number) => (n >= 1_000_000 ? `${Math.round(n / 100_000) / 10}M` : `${Math.round(n / 1000)}k`)

export const bar = (percent: number) => {
  const halves = Math.max(0, Math.min(BAR_CELLS * 2, Math.round((percent / 100) * BAR_CELLS * 2)))
  const full = Math.floor(halves / 2)
  const half = halves % 2
  return { filled: '▰'.repeat(full), half: '▰'.repeat(half), empty: '▰'.repeat(BAR_CELLS - full - half) }
}

const clockText = (ms: number) => {
  const total = Math.max(0, Math.ceil(ms / 1000))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  const pad = (n: number) => String(n).padStart(2, '0')
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`
}

// Czas do resetu: „46 min”, „3 h 46 min”, a powyżej doby dni i godziny („4 d 3 h”).
export const resetText = (resetsAt: string | undefined, now: number) => {
  if (!resetsAt) return ''
  const ms = Date.parse(resetsAt) - now
  if (!(ms > 0)) return ''
  const minutes = Math.round(ms / 60000)
  if (minutes < 60) return ` ${minutes} min`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return minutes % 60 ? ` ${hours} h ${minutes % 60} min` : ` ${hours} h`
  const days = Math.floor(hours / 24)
  return hours % 24 ? ` ${days} d ${hours % 24} h` : ` ${days} d`
}

// Termometr cache (desktop): słupek opada z odliczaniem i zmienia kolor - gorący czerwony
// w trakcie pracy, potem pomarańczowy, od połowy czasu niebieski, zimny zamarza z płatkiem śniegu.
export type Heat = 'hot' | 'warm' | 'cool' | 'cold' | 'none'
const HEAT = { hot: '#E05A4F', warm: '#E3A33A', cool: '#6AA5E8', cold: '#B5D4F4', none: '#55544F' } as const
export const THERMO_W = 26
export const THERMO_H = 30

export function heatOf(isWorking: boolean, leftRatio: number | null): Heat {
  if (isWorking) return 'hot'
  if (leftRatio === null) return 'none'
  if (leftRatio <= 0) return 'cold'
  return leftRatio > 0.5 ? 'warm' : 'cool'
}

export function thermoSvg(heat: Heat, leftRatio: number, frame: number): string {
  const c = HEAT[heat]
  const level = heat === 'hot' ? 1 : heat === 'cold' || heat === 'none' ? 0 : Math.min(1, Math.max(0.08, leftRatio))
  const h = 18 * level
  const column = h > 0 ? `<rect x="9.5" y="${(22 - h).toFixed(1)}" width="3" height="${(h + 1).toFixed(1)}" rx="1.5" fill="${c}"/>` : ''
  const waves =
    heat === 'hot'
      ? `<path d="M4 ${frame % 2 ? 5 : 7}q-1 2 0 4M18 ${frame % 2 ? 7 : 5}q1 2 0 4" stroke="${c}" stroke-width=".9" fill="none" stroke-linecap="round"/>`
      : ''
  const flake =
    heat === 'cold'
      ? `<g transform="translate(21 6) rotate(${(frame * 30) % 360})"><path d="M0-4.5v9M-3.9-2.25l7.8 4.5M-3.9 2.25l7.8-4.5" stroke="${c}" stroke-width="1.1" stroke-linecap="round"/></g>`
      : ''
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${THERMO_W}" height="${THERMO_H}" viewBox="0 0 ${THERMO_W} ${THERMO_H}">` +
    `<rect x="8" y="2" width="6" height="20" rx="3" fill="#1F1F1D" stroke="#6B6A65" stroke-width=".8"/>` +
    `${column}<circle cx="11" cy="24" r="4.5" fill="${c}" stroke="#6B6A65" stroke-width=".8"/>` +
    `<path d="M16 9h2M16 13h2M16 17h2" stroke="#55544F" stroke-width=".8"/>${waves}${flake}</svg>`
  )
}

// Zegar limitu (desktop): łuk w kolorze progu i wskazówka, która lekko drga, a od 80% trzęsie się.
export const GAUGE_W = 36
export const GAUGE_H = 24
const GAUGE_PX_W = 30
const GAUGE_PX_H = 20
const GAUGE_COLOR: Record<string, string> = { success: '#4EBA65', warning: '#E3A33A', error: '#E05A4F' }

function arcPoint(f: number, r = 14) {
  const a = Math.PI * Math.min(1, Math.max(0, f))
  return { x: 18 - r * Math.cos(a), y: 20 - r * Math.sin(a) }
}

export function gaugeSvg(percent: number | null, frame: number): string {
  const track = `<path d="M4 20 A14 14 0 0 1 32 20" stroke="#3D3D3A" stroke-width="4" fill="none" stroke-linecap="round"/>`
  if (percent === null) {
    return (
      `<svg xmlns="http://www.w3.org/2000/svg" width="${GAUGE_W}" height="${GAUGE_H}" viewBox="0 0 ${GAUGE_W} ${GAUGE_H}">` +
      `${track}<circle cx="18" cy="20" r="2" fill="#55544F"/></svg>`
    )
  }
  const f = percent / 100
  const c = GAUGE_COLOR[colorFor(percent)]!
  const end = arcPoint(f)
  const fill = f > 0.005 ? `<path d="M4 20 A14 14 0 0 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}" stroke="${c}" stroke-width="4" fill="none" stroke-linecap="round"/>` : ''
  const jitter = percent >= 80 ? (frame % 2 === 0 ? -0.035 : 0.035) : [0, 0.012, 0, -0.012][frame % 4]!
  const tip = arcPoint(f + jitter, 11.5)
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${GAUGE_W}" height="${GAUGE_H}" viewBox="0 0 ${GAUGE_W} ${GAUGE_H}">` +
    `${track}${fill}<line x1="18" y1="20" x2="${tip.x.toFixed(2)}" y2="${tip.y.toFixed(2)}" stroke="#F5F4EF" stroke-width="1.4" stroke-linecap="round"/>` +
    `<circle cx="18" cy="20" r="2" fill="#F5F4EF"/></svg>`
  )
}

const LIMIT_LABELS: Record<string, string> = { five_hour: '5h', seven_day: '7d', spend_limit: '$' }

// Czas życia cache z opcji moda.
export const ttlOf = (options: PluginOptions) => (options.cacheTtl === '5m' ? 5 * 60_000 : 60 * 60_000)

// Start sesji (po silniku): zużycie i odliczanie cache, przerysowanie co sekundę.
export async function cacheStart($: EngineInterface) {
  const current = await $.session.usage()
  await update($, usage, () => toUsage(current.context, current.rateLimits))
  $.clock.every(1000, () => $.ui.invalidate('ui.render'))
}

// Koniec tury Claude'a: cache świeży od teraz.
export async function cacheTurn($: EngineInterface, e: Ev<'turn.complete'>) {
  if (e.agentId) return
  const now = await $.clock.now()
  await update($, lastReplyAt, () => now)
}

export function cacheHooks(on: On) {
  // Fork po transkrypcie (np. podtrzymanie z cache-tax) też odświeża cache.
  on('model.fork', async ($, e, next) => {
    const result = await next(e)
    const reply = 'value' in result ? result.value : undefined
    if (reply?.isAnswered && reply.usage.cache_read_input_tokens > 0) {
      const now = await $.clock.now()
      await update($, lastReplyAt, () => now)
    }
    return result
  })

  on('session.measure', async ($, e, next) => {
    await update($, usage, () => toUsage(e.context, e.rateLimits))
    return next(e)
  })
}

// Rysunek limitu wg motywu: zegar, bombka (święta) albo start rakiety z wybuchem (Sylwester), w kolorze progu.
export function limitSvg(theme: Theme, percent: number | null, frame: number): string {
  if (theme === 'swieta') return baubleSvg(percent, colorFor(percent ?? 0), frame)
  if (theme === 'sylwester') return launchSvg(percent, colorFor(percent ?? 0), frame)
  return gaugeSvg(percent, frame)
}

export async function cacheRow($: EngineInterface, e: PaneEvent, ctx: Ctx, ttlMs: number) {
  const kit = $.ui.resolve(e)
  const { Box, Text } = kit
  // Obrazki tylko na desktopie (terminal ma kropki i segmenty).
  const Svg = e.surface === 'desktop' && 'Svg' in kit ? kit.Svg : null
  const now = await $.clock.now()
  const repliedAt = await read($, lastReplyAt)
  const current = await read($, usage)
  const leftRatio = repliedAt === null ? null : (repliedAt + ttlMs - now) / ttlMs
  const heat = heatOf(ctx.isWorking, leftRatio)
  const frame = Math.floor(now / 1000)

  const segments = (percent: number | null, color: string) => {
    if (percent === null) return <Text color={EMPTY_SEGMENT}>{'▰'.repeat(BAR_CELLS)}</Text>
    const s = bar(percent)
    return (
      <Text>
        <Text color={color}>{s.filled}</Text>
        <Text color={color} dimColor>
          {s.half}
        </Text>
        <Text color={EMPTY_SEGMENT}>{s.empty}</Text>
      </Text>
    )
  }

  // Cache: znak (kropka bez Svg, termometr na desktopie) niesie kolor, czas zostaje zwykłym tekstem.
  let mark = <Text dimColor>○</Text>
  let label = <Text dimColor> --:--</Text>
  if (ctx.isWorking) {
    mark = <Text color="success">●</Text>
    label = <Text dimColor> teraz</Text>
  } else if (repliedAt !== null) {
    const left = repliedAt + ttlMs - now
    const usedPercent = 100 - (left / ttlMs) * 100
    mark = <Text color={left > 0 ? colorFor(usedPercent) : 'error'}>{left > 0 ? '●' : '○'}</Text>
    label = (
      <Text bold={left > 0} dimColor={!(left > 0)}>
        {' '}
        {left > 0 ? clockText(left) : 'zimny'}
      </Text>
    )
  }

  const ctxPercent = current?.contextPercent ?? null
  const tokens = current?.contextTokens ?? null
  const window = current?.contextWindow ?? null
  const limits: Limit[] = current?.limits ?? []

  // Licznik: etykieta, zegar (desktop) albo segmenty, procent i dopisek (reset limitu, tokeny).
  const meter = (key: string, name: string, percent: number | null, tail = '', width?: number) => (
    <Box key={key} flexDirection="row" flexShrink={0} alignItems="center" width={width}>
      <Box width={LABEL_COLS} flexShrink={0}>
        <Text dimColor>{name}</Text>
      </Box>
      {Svg ? <Svg source={limitSvg(ctx.theme, percent, frame)} alt={`${name} ${percent === null ? '--' : Math.round(percent)}%`} width={GAUGE_PX_W} height={GAUGE_PX_H} /> : null}
      <Text>
        {Svg ? null : segments(percent, colorFor(percent ?? 0))}
        {percent === null ? <Text dimColor>  --%</Text> : <Text bold> {String(Math.round(percent)).padStart(3)}%</Text>}
        {tail ? <Text dimColor>{tail}</Text> : null}
      </Text>
    </Box>
  )

  // Siatka 2×2: po lewej limity (5h u góry, 7d na dole), po prawej cache u góry i ctx na dole.
  const limitMeter = (limit: Limit | undefined) =>
    limit ? meter(limit.kind, LIMIT_LABELS[limit.kind] ?? limit.kind, limit.percentUsed, resetText(limit.resetsAt, now), FIRST_COLS) : <Box width={FIRST_COLS} />
  const other = limits.filter(l => l.kind !== 'five_hour' && l.kind !== 'seven_day')
  return (
    <Box key="cache" flexDirection="column">
      <Box key="cache-line" flexDirection="row" columnGap={3} alignItems="center">
        {limitMeter(limits.find(l => l.kind === 'five_hour'))}
        <Box key="cache-ttl" flexDirection="row" flexShrink={0} alignItems="center">
          <Text dimColor>cache </Text>
          {Svg ? <Svg source={ctx.theme === 'swieta' ? snowmanSvg(heat, leftRatio ?? 0, frame) : ctx.theme === 'sylwester' ? champagneSvg(heat, leftRatio ?? 0, frame) : thermoSvg(heat, leftRatio ?? 0, frame)} alt={`cache: ${heat}`} width={20} height={23} /> : mark}
          {label}
        </Box>
      </Box>
      <Box key="limits-line" flexDirection="row" columnGap={3} alignItems="center">
        {limitMeter(limits.find(l => l.kind === 'seven_day'))}
        {meter('ctx', 'ctx', ctxPercent, tokens !== null && window !== null ? ` ${kTokens(tokens)} / ${kTokens(window)}` : '')}
      </Box>
      {/* Inne limity (np. wydatków) w trzeciej linii. */}
      {other.length ? (
        <Box key="more-limits" flexDirection="row" columnGap={3} alignItems="center">
          {other.map(l => limitMeter(l))}
        </Box>
      ) : null}
    </Box>
  )
}
