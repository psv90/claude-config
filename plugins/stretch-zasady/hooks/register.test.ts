import { expect, test } from 'claude-code/testing'

import { GUIDE } from './register'

test('dokleja zasady cc-stretch do wiadomości z pola wpisywania', async ($, on) => {
  let context: readonly string[] | undefined
  on('prompt.submit', ($, e) => {
    context = e.context
    return { text: e.text } as never
  })
  await $.prompt.submit({ text: 'hej', origin: { kind: 'composer' } } as never)
  expect(context).toEqual([GUIDE])
})

test('nie dokleja do komend ani do wiadomości spoza pola wpisywania', async ($, on) => {
  const seen: (readonly string[] | undefined)[] = []
  on('prompt.submit', ($, e) => {
    seen.push(e.context)
    return { text: e.text } as never
  })
  await $.prompt.submit({ text: '/panel-pamieci', origin: { kind: 'composer' } } as never)
  await $.prompt.submit({ text: 'hej', origin: { kind: 'hook' } } as never)
  expect(seen.every(c => !c?.includes(GUIDE))).toBe(true)
})
