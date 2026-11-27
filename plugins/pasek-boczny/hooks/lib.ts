// Wspólne drobiazgi części panelu: czas, przycinanie, opis narzędzia, folder konfiguracji.
import type { EngineInterface, Events, RenderInput } from 'claude-code'

export type PaneEvent = RenderInput<'Pane'>
// Wejście i `next` zdarzenia: wspólne zdarzenia rejestruje raz register.tsx i woła po kolei części.
export type Ev<N extends keyof Events> = Parameters<Events[N]>[1]
export type NextOf<N extends keyof Events> = Parameters<Events[N]>[2]
// To, co pasek nad polem dostawał w e.props, a panel liczy sam.
export type Ctx = { isWorking: boolean; columns: number; theme: Theme }

// Motyw panelu. Opcja moda „motyw”: auto (wg daty), zwykly, swieta, sylwester.
export type Theme = 'zwykly' | 'swieta' | 'sylwester'
// Daty w trybie auto (miesiąc·100 + dzień, włącznie): świąteczny 16.11-14.12, sylwestrowy 28.12-1.01.
const SWIETA_FROM = 1116
const SWIETA_TO = 1214
const SYLWESTER_FROM = 1228
const SYLWESTER_TO = 101

export function themeOf(setting: unknown, now: number): Theme {
  if (setting === 'zwykly' || setting === 'swieta' || setting === 'sylwester') return setting
  // Bez prawdziwej daty (zegar niedostępny albo zero w testach) zostaje zwykły motyw.
  if (!(now > 0)) return 'zwykly'
  const d = new Date(now)
  const md = (d.getMonth() + 1) * 100 + d.getDate()
  if (md >= SWIETA_FROM && md <= SWIETA_TO) return 'swieta'
  if (md >= SYLWESTER_FROM || md <= SYLWESTER_TO) return 'sylwester'
  return 'zwykly'
}

// Dokleja kawałek rysunku na wierzch gotowego SVG (przed zamknięciem).
export const overlay = (svg: string, extra: string) => svg.replace(/<\/svg>$/, `${extra}</svg>`)

// Pusty segment: ciemna szarość tuż jaśniejsza od tła paska.
export const EMPTY_SEGMENT = '#3D3D3A'

export function clock(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

export const cut = (s: string, n: number) => (n <= 0 ? '' : s.length > n ? `${s.slice(0, Math.max(1, n - 1))}…` : s)

export const fileName = (p: unknown) => String(p ?? '').split(/[\\/]/).pop() ?? ''

// Lista zadań aplikacji desktop (Code tab) i jej zamknięcie.
export const PLAN_TOOL = 'mcp__ccd_turn__update_plan'
export const WRAP_TOOL = 'mcp__ccd_turn__wrap_up'

// Krótki opis tego, co robi narzędzie (Claude albo agent).
export function labelOf(tool: string, input: Record<string, unknown>): string {
  if (/^(Read|NotebookRead)$/.test(tool)) return `czyta ${fileName(input.file_path ?? input.notebook_path)}`
  if (/^(Grep|Glob)$/.test(tool)) return 'przeszukuje pliki'
  if (/^(Edit|MultiEdit|Write|NotebookEdit)$/.test(tool)) return `edytuje ${fileName(input.file_path ?? input.notebook_path)}`
  if (/^(Bash|PowerShell)$/.test(tool)) {
    const cmd = String(input.command ?? '').replace(/\s+/g, ' ').trim()
    return cmd ? `uruchamia ${cut(cmd, 40)}` : 'uruchamia polecenie'
  }
  if (/^Web(Fetch|Search)$/.test(tool)) return 'szuka w sieci'
  if (tool === 'Agent') return input.description ? `zleca agentowi: ${String(input.description)}` : 'zleca agentowi'
  if (tool === 'Skill') return `wczytuje umiejętność ${String(input.skill ?? '')}`
  if (/^(TodoWrite|TaskCreate|TaskUpdate|TaskList|TaskGet)$/.test(tool) || tool === PLAN_TOOL) return 'planuje kroki'
  if (tool === WRAP_TOOL) return 'podsumowuje'
  if (tool.startsWith('mcp__')) return `korzysta z ${tool.split('__')[1] ?? 'MCP'}`
  return tool
}

// Folder konfiguracji Claude Code (tam leżą pamięć projektów i dane modów).
export async function configDir($: EngineInterface): Promise<string> {
  const home = (await $.env.get('USERPROFILE')) || (await $.env.get('HOME'))
  return (await $.env.get('CLAUDE_CONFIG_DIR')) || `${home}/.claude`
}
