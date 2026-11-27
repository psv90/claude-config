// Cache i limity
export type Limit = { kind: string; percentUsed: number; resetsAt?: string }
export type Usage = {
  contextPercent: number | null
  contextTokens?: number | null
  contextWindow?: number | null
  limits: Limit[]
}

// Postęp zadania
export type Task = { id: string; subject: string; active: string; status: 'pending' | 'in_progress' | 'completed' }
export type Activity = { label: string; steps: number; startedAt: number | null; isWorking: boolean }
// Tempo listy: kiedy powstała, kiedy ukończono ostatni krok i ile ich było.
export type Pace = { startedAt: number | null; lastDoneAt: number | null; done: number }

// Agenci: dane z $.agent.list() plus to, co mod dopisał sam.
export type AgentRow = {
  id: string
  type: string
  description: string
  status: 'pending' | 'running' | 'waiting' | 'idle' | 'completed' | 'failed' | 'killed'
  startedAt: number
  endedAt: number | null
  label: string
}

// Pamięć projektu
export type Note = { file: string; name: string; description: string; folder: string; body: string }
export type Index = Record<string, Note>

// Co dalej
export type Questions = string[]
/** Propozycja pominięta przez użytkownika: ile razy, kiedy ostatnio i w którym projekcie (ścieżka folderu sesji). */
export type Ignored = { text: string; misses: number; lastAt: number; project?: string }
/** Co się stało z propozycją; brak = jeszcze nic (przyciski wciąż na ekranie). */
export type Fate = 'wybrana' | 'pominieta' | 'zablokowana' | 'pozniej'
/** Jedna pokazana trójka propozycji: kiedy, w którym projekcie, w której rozmowie i los każdej z nich. */
export type Round = { at: number; project: string; session?: string; items: { text: string; fate?: Fate }[] }

// Na później: `chat` to id czatu aplikacji desktopowej (`local_…`), w którym zapisano prompt.
export type LaterNote = { text: string; at: number; chat?: string }
export type LaterGroups = Record<string, LaterNote[]>

declare module 'claude-code' {
  interface PluginState {
    'pasek-boczny': {
      cacheLastReplyAt: number | null
      cacheUsage: Usage | null
      progresTasks: Task[]
      progresActivity: Activity
      progresPace: Pace
      agenciRows: AgentRow[]
      pamiecIndex: Index
      pamiecProjects: string
      pamiecProject: string | null
      pamiecIsOpen: boolean
      pamiecDismissed: string[]
      coDalejQuestions: Questions
      coDalejBlocked: Ignored[]
      coDalejIsConfirmingAll: boolean
      coDalejIsRefreshing: boolean
      coDalejPicked: Questions
      coDalejHistory: Round[]
      coDalejView: 'historia' | 'zablokowane'
      laterCount: number
      laterFirst: string
      laterGroups: LaterGroups
      laterSelected: string
      laterConfirm: string
      laterConfirmAll: boolean
      laterConfirmClear: '' | 'group' | 'all'
      laterDraining: string
      laterAddingGroup: boolean
      // Motyw wybrany komendą /pasek-motyw (null: z opcji moda albo wg daty).
      motyw: string | null
    }
  }
}