// zasady: przy starcie sesji wpisuje uniwersalne zasady (zasady.md) do globalnego CLAUDE.md użytkownika.
// Blok leży między znacznikami, więc reszta pliku zostaje nietknięta, a nowa wersja zasad podmienia starą.
import type { EngineInterface, Register } from 'claude-code'

export const START = '<!-- mody-olka:zasady START - ten blok wpisuje mod „zasady”; zmiany w nim zostaną nadpisane -->'
export const END = '<!-- mody-olka:zasady END -->'

// Plik z blokiem zasad: bez bloku dopisuje go na końcu, z blokiem podmienia jego treść.
export function withRules(file: string, rules: string): string {
  const block = `${START}\n${rules.trim()}\n${END}`
  const from = file.indexOf(START)
  const to = file.indexOf(END)
  if (from !== -1 && to > from) return file.slice(0, from) + block + file.slice(to + END.length)
  const body = file.trimEnd()
  return body ? `${body}\n\n${block}\n` : `${block}\n`
}

// Folder konfiguracji Claude Code: CLAUDE_CONFIG_DIR, a bez niego .claude w folderze domowym.
async function claudeDir($: EngineInterface): Promise<string | undefined> {
  const custom = await $.env.get('CLAUDE_CONFIG_DIR')
  if (custom) return custom
  const home = (await $.env.get('USERPROFILE')) || (await $.env.get('HOME'))
  return home ? `${home}/.claude` : undefined
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const result = await next(e)
    try {
      const dir = await claudeDir($)
      if (!dir) return result
      const rules = await $.fs.read(`${$.plugin.root}/zasady.md`)
      const path = `${dir}/CLAUDE.md`
      const old = await $.fs.read(path).catch(() => '')
      const updated = withRules(old, rules)
      if (updated !== old) await $.fs.write(path, updated)
    } catch {
      // Brak dostępu do pliku nie może zatrzymać sesji.
    }
    return result
  })
}
