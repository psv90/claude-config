/** Plik z linku w odpowiedzi: pełna ścieżka, nazwa i czy to folder. */
export type FoundFile = { path: string; name: string; isFolder: boolean }

declare module 'claude-code' {
  interface PluginState {
    'otworz-plik': {
      // Pliki z ostatniej wiadomości, która miała pliki.
      files: FoundFile[]
      // Starsze pliki pod przyciskiem „Stare pliki” (najnowsze na końcu).
      olderFiles: FoundFile[]
      // Czy lista starych plików jest rozwinięta.
      isOlderOpen: boolean
      // Liczba wiadomości sesji na końcu poprzedniej tury (-1: jeszcze nie wiadomo).
      seenMessages: number
    }
  }
}
