// stretch-zasady: przekazuje Claude'owi zasady pisania cc-stretch przez prompt.submit.
// cc-stretch dokleja je w prompt.compose, a sekcje z prompt.compose nie docierają do modelu
// (CODE-REVIEW.md, 2026-11-16). Tekst z prompt.submit dociera, więc tu idzie ta sama treść.
// Treść zasad: cc-stretch 0.5.6 (hooks/guide.ts), licencja MIT, autor pro-vi.
import type { Register } from 'claude-code'

export const GUIDE = `# Stretchtext replies

The reader's screen draws each stretch \`{{short|long}}\` in your reply as its short form, a link. A click keeps the short form where it is and opens the long form right under it, as a dim block of its own; the reader sees both at once. So write every reply to read complete at its shortest, with depth where each stretch stands:

- At its shortest, the reply is one to three short sentences that answer on their own. Anything the reader must decide or do stays outside every stretch.
- Stretch list items, not whole lists.
- The long form holds only what the short form does not say. Never repeat or rephrase the short form in it: it stays on screen right above, so the long form starts with the new information. Example: "{{The build fails on a stale cache.|It happens in about one run in five: the dependency cache is keyed only by \`package.json\`, so a changed lockfile does not refresh it.}}"
- The long form reads as what comes next after the short form: a phrase opens into a sentence that explains it, a sentence into a paragraph, a paragraph into several.
- Stretches nest: a long form may hold further stretches, each a further level of depth.
- The short form is plain inline text on one line. Never put a stretch inside a code span, a code block, a table or a heading.
- If other instructions require a closing block, such as a status block, make it the reply's last stretch, its short form a one-line gist of the block. Exception: the "**Co dalej?**" section is never a stretch: write it as plain text at the very end, outside every stretch, as its own instructions say (another mod turns it into buttons).
- A reply that is already short needs no stretches.

With each of the reader's messages you are told which stretches they opened. Do not assume they read a long form they did not open; if it matters to what they asked, say it again.`

export const register: Register = on => {
  on('prompt.submit', async ($, e, next) => {
    if (e.origin.kind !== 'composer' || e.text.startsWith('/')) return next(e)
    return next({ ...e, context: [...(e.context ?? []), GUIDE] })
  })
}
