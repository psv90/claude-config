// Wspólne dla testów: propsy panelu bocznego, jak je podaje desktop.
import type { RenderPropsOf } from 'claude-code'

export const props: RenderPropsOf['Pane'] = {
  title: 'Pasek',
  isFocused: false,
  bodyColumns: 60,
  placement: 'dock',
  scroll: { offset: 0, bodyRows: 30 },
  view: {},
}
