// pasek-boczny: jeden panel w prawym pasku bocznym zamiast pasków nad polem wpisywania.
// Łączy dawne mody pamiec-projektu, cache-bar, progres-bar, agenci, later i co-dalej: każda część ma
// własny plik z logiką i wierszem, a ten moduł składa wiersze w jeden panel, od góry:
// prompty na później, projekt, cache i limity, postęp, agenci, propozycje „Co dalej?”.
// Zdarzenie wolno zarejestrować tylko raz, więc wspólne zdarzenia są tu i wołają części po kolei;
// zdarzenia jednej części rejestruje ona sama (*Hooks).
import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

import { agenciHooks, agenciRow, agenciStart, agenciTool } from './agenci'
import { cacheHooks, cacheRow, cacheStart, cacheTurn, ttlOf } from './cache'
import { laterHooks, laterRow, laterStart, laterTurn } from './later'
import { coDalejHooks, coDalejRow, coDalejSection, coDalejStart, coDalejSubmit, coDalejTurn } from './co-dalej'
import { pamiecHooks, pamiecOptions, pamiecRow, pamiecStart, pamiecTool } from './pamiec'
import { themeOf } from './lib'
import { CARD, GARLAND_H, SNOWBALL_H, garlandSvg, snowballFightSvg } from './swieta'
import { PROGRES_SECTION, isWorkingNow, progresHooks, progresRow, progresStart, progresSubmit, progresTool, progresTurn } from './progres'

// Motyw wybrany komendą /pasek-motyw: trzymany w $.store (między sesjami), a w sesji w atomie do rysowania.
const motyw = atom({ plugin: 'pasek-boczny', key: 'motyw' } as const, null as string | null)
const MOTYW_KEY = 'motyw'
const MOTYWY = ['auto', 'zwykly', 'swieta', 'sylwester'] as const

const PANE = 'pasek-boczny'
const TITLE = 'Pasek'
const OPEN_DELAY_MS = 1500

export const register: Register = (on, options) => {
  const ttlMs = ttlOf(options)
  const pamiecOpts = pamiecOptions(options)
  pamiecHooks(on)
  cacheHooks(on)
  progresHooks(on)
  agenciHooks(on)
  laterHooks(on)
  coDalejHooks(on)

  on('session.start', async ($, e, next) => {
    const result = await next(e)
    await $.command.register({ name: 'pasek', description: 'Otwiera panel boczny z pamięcią projektu, cache, postępem, agentami, promptami na później i propozycjami' })
    await $.command.register({ name: 'pasek-motyw', description: 'Motyw panelu: auto, zwykly, swieta albo sylwester', argumentHint: 'auto | zwykly | swieta | sylwester' })
    const saved = await $.store.get(MOTYW_KEY).catch(() => undefined)
    await update($, motyw, () => (typeof saved === 'string' ? saved : null))
    // Otwierany chwilę po innych panelach (sesje, pamięć), żeby jako ostatnio otwarty był tym pokazanym.
    void $.clock
      .sleep(OPEN_DELAY_MS)
      .then(() => $.ui.open({ id: PANE, title: TITLE }))
      .catch(() => undefined)
    // Każda część osobno: błąd jednej nie zatrzymuje pozostałych.
    await pamiecStart($, pamiecOpts).catch(() => undefined)
    await cacheStart($).catch(() => undefined)
    progresStart($)
    await agenciStart($).catch(() => undefined)
    await laterStart($).catch(() => undefined)
    await coDalejStart($, e).catch(() => undefined)
    return result
  })

  on('command.run', { command: 'pasek' }, async $ => {
    const { isPlaced } = await $.ui.open({ id: PANE, title: TITLE })
    return { text: isPlaced ? 'Otworzyłem panel boczny.' : 'Za mało miejsca na panel: poszerz okno.' }
  })

  // /pasek-motyw <motyw>: zapisuje wybór na stałe; „auto” wraca do opcji moda i dat.
  on('command.run', { command: 'pasek-motyw' }, async ($, e) => {
    const want = e.args.trim().toLowerCase()
    const now = await read($, motyw)
    if (!(MOTYWY as readonly string[]).includes(want)) {
      return { text: `Motyw panelu: ${now ?? 'auto'}. Wpisz /pasek-motyw z jednym z: ${MOTYWY.join(', ')}.` }
    }
    const value = want === 'auto' ? null : want
    if (value === null) await $.store.delete(MOTYW_KEY)
    else await $.store.set(MOTYW_KEY, value)
    await update($, motyw, () => value)
    return { text: `Motyw panelu: ${want}.` }
  })

  on('prompt.compose', async ($, e, next) => {
    const { sections } = await next(e)
    const coDalej = await coDalejSection($).catch(() => null)
    return { sections: [...sections, PROGRES_SECTION, ...(coDalej ? [coDalej] : [])] }
  })

  on('prompt.submit', async ($, e, next) => {
    // Części osobno (jak przy starcie): błąd jednej nie zatrzymuje pozostałych ani promptu.
    await progresSubmit($, e).catch(() => undefined)
    await coDalejSubmit($, e).catch(() => undefined)
    return next(e)
  })

  on('tool.call', async ($, e, next) => {
    await pamiecTool($, e).catch(() => undefined)
    await agenciTool($, e).catch(() => undefined)
    return progresTool($, e, next)
  })

  on('turn.complete', async ($, e, next) => {
    await cacheTurn($, e).catch(() => undefined)
    await progresTurn($, e).catch(() => undefined)
    await laterTurn($, e).catch(() => undefined)
    await coDalejTurn($, e).catch(() => undefined)
    return next(e)
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box } = $.ui.resolve(e)
    const ctx = { isWorking: await isWorkingNow($), columns: e.props.bodyColumns, theme: themeOf((await read($, motyw)) ?? options.motyw, await $.clock.now().catch(() => 0)) }
    const rows = [
      // Wiersz, który się nie narysował, znika; reszta panelu zostaje.
      // Prompty na później zawsze na samej górze.
      await laterRow($, e, ctx).catch(() => null),
      await pamiecRow($, e, ctx).catch(() => null),
      await cacheRow($, e, ctx, ttlMs).catch(() => null),
      await progresRow($, e, ctx).catch(() => null),
      await agenciRow($, e, ctx).catch(() => null),
      await coDalejRow($, e, ctx).catch(() => null),
    ].filter(r => r !== null)
    if (ctx.theme !== 'swieta' || e.surface !== 'desktop') {
      return (
        // Dwie puste linie między sekcjami (na później, pamięć, cache, postęp, agenci, propozycje).
        <Box flexDirection="column" paddingX={1} gap={2}>
          {rows}
        </Box>
      )
    }
    // Święta w aplikacji: girlanda przybita u góry, sekcje na kartach, bitwa na śnieżki na dole; tło panelu zostaje jego własne.
    const { Svg } = $.ui.resolve(e)
    return (
      <Box flexDirection="column">
        <Svg source={garlandSvg()} alt="Girlanda z lampkami" height={GARLAND_H} />
        <Box flexDirection="column" paddingX={1} gap={1}>
          {rows.map((row, i) => (
            <Box key={`karta-${i}`} {...CARD} paddingX={1} flexDirection="column">
              {row}
            </Box>
          ))}
        </Box>
        {/* isInteractive: rysunek w osobnej ramce, gdzie animacje CSS (lot śnieżki) zawsze działają; jako obrazek stał. */}
        <Svg source={snowballFightSvg()} alt="Dzieci rzucają się śnieżkami" height={SNOWBALL_H} isInteractive />
      </Box>
    )
  })
}
