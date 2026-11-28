// Ozdoby rozmowy (kierunek C „Ciepły dom”): złota bombka zamiast znacznika 🟢 i śnieg na dymku użytkownika.
import type { ThemeMessageRule } from 'claude-code'

// Złota bombka z czerwonym paskiem, zawieszką i odblaskiem (20 × 22).
export const BAUBLE = `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="22" viewBox="0 0 20 22">
<defs>
<radialGradient id="zl" cx="35%" cy="32%" r="75%"><stop offset="0" stop-color="#fff0b8"/><stop offset=".35" stop-color="#f2c14e"/><stop offset="1" stop-color="#a8761f"/></radialGradient>
<linearGradient id="cap" x1="0" x2="1"><stop offset="0" stop-color="#8a6a2a"/><stop offset=".45" stop-color="#e9cf86"/><stop offset="1" stop-color="#7a5a22"/></linearGradient>
<clipPath id="kula"><circle cx="10" cy="13.6" r="7.6"/></clipPath>
</defs>
<circle cx="10" cy="2.2" r="1.5" fill="none" stroke="#c9a55a" stroke-width=".9"/>
<rect x="7.5" y="3.3" width="5" height="2.7" rx=".7" fill="url(#cap)"/>
<circle cx="10" cy="13.6" r="7.6" fill="url(#zl)"/>
<g clip-path="url(#kula)">
<rect x="0" y="11.7" width="20" height="3.8" fill="#d4213d"/>
<rect x="0" y="11.4" width="20" height=".55" fill="#fff0b8" opacity=".85"/>
<rect x="0" y="15.3" width="20" height=".55" fill="#fff0b8" opacity=".85"/>
<circle cx="6" cy="13.6" r=".6" fill="#fbf3dc"/><circle cx="10" cy="13.6" r=".6" fill="#fbf3dc"/><circle cx="14" cy="13.6" r=".6" fill="#fbf3dc"/>
</g>
<ellipse cx="6.9" cy="9.9" rx="2.1" ry="1.2" transform="rotate(-35 6.9 9.9)" fill="#fff" opacity=".8"/>
<circle cx="9.1" cy="8.6" r=".55" fill="#fff" opacity=".8"/>
</svg>`

// Plakietka „Ho ho ho!” obok bombki: czerwona tabliczka ze złotą ramką (76 × 24).
export const HOHOHO = `<svg xmlns="http://www.w3.org/2000/svg" width="76" height="24" viewBox="0 0 76 24">
<rect x="4.5" y="5.5" width="70" height="17" rx="8.5" fill="#b3202c" stroke="#e6c46c" stroke-width="1"/>
<text x="41" y="17.6" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="11.5" font-style="italic" font-weight="700" fill="#fff7ec">Ho ho ho!</text>
</svg>`

// Znacznik 🟢 na samym początku odpowiedzi (z końcem linii po nim). Zwraca resztę tekstu albo null, gdy znacznika nie ma.
export function withoutMarker(text: string): string | null {
  const m = /^\s*🟢[ \t]*(\r?\n)?/u.exec(text)
  return m ? text.slice(m[0].length) : null
}

const RED = '#7c1f26'
const GOLD = '#b8913f'
const SNOW = '#fbf3dc'
const ICE = '#d9eef9'

// Dymek w siatce 120 × 80 (wariant „Dwie warstwy”: błękitna fala z tyłu, spokojna kremowa zaspa z przodu,
// sople i prezent), cięty na dziewięć części (góra 20, prawo 30, dół 25, lewo 30) i rysowany w skali 1,6 (`size`).
// Bez `repeat`: środek się rozciąga. Przy powtarzaniu aplikacja zostawiała pod soplami czerwone skrawki kafelków.
// Szerokie rogi (48 punktów) rysują się raz: czapki śniegu u góry, zaokrąglone końce zasp z soplami i prezent.
// Środek (od x 30 do x 90) ma gładkie fale i wąskie sople, które przy długich wiadomościach się poszerzają.
// Aplikacja kładzie pod słowami pasek koloru `backgroundColor` (śnieg jest za jasny dla kremowego tekstu), więc
// `paddingBottom` sięga ponad najwyższą falę (y 55,5 → (80 − 55,5) × 1,6 ≈ 40, z zapasem 42).
// Czerwony dymek kończy się na y 64, a zaspa sięga do y 71, więc spod śniegu nic czerwonego nie wystaje.
const BODY = 'M15 5H105A14 14 0 0 1 119 19V50A14 14 0 0 1 105 64H15A14 14 0 0 1 1 50V19A14 14 0 0 1 15 5Z'

// Gładka linia przez punkty: każdy odcinek to krzywa z poziomymi stycznymi.
function smooth(points: readonly (readonly [number, number])[]): string {
  let d = ''
  for (let i = 0; i < points.length - 1; i++) {
    const [x0, y0] = points[i]!
    const [x1, y1] = points[i + 1]!
    const mx = (x0 + x1) / 2
    d += `C${mx} ${y0} ${mx} ${y1} ${x1} ${y1}`
  }
  return d
}

// Zaspa: zaokrąglony lewy koniec, środek przez punkty `mid`, zaokrąglony prawy koniec, płaski dół na y 71.
export function drift(mid: readonly (readonly [number, number])[], edge = 59): string {
  return (
    `M1.5 71C0 67 0 61 3.5 59C7 57 13 ${edge - 1} 18 ${edge}C22 ${edge} 26 ${edge} 30 ${edge}` +
    smooth([[30, edge], ...mid, [90, edge]]) +
    `C96 ${edge} 104 ${edge - 1} 111 ${edge - 0.5}C116 ${edge} 120 61 118.5 66C118 68.5 118 70 118 71Z`
  )
}

const BACK_WAVE = drift([[42, 56], [60, 58.5], [76, 56]], 57.5)
const FRONT_DRIFT = drift([[50, 59], [70, 60.5]], 60)
// Sople w rogach (rysują się raz) i węższe w środku (rozciągają się z dymkiem).
const ICICLES = [
  ...[[4, 7], [10, 4], [16, 8], [23, 5]].map(([x, len]) => `M${x} 71l2 ${len} 2-${len}Z`),
  // środek: gęsto i wąsko, bo przy długich wiadomościach rozciąga się nawet pięciokrotnie
  ...[6, 8, 4, 9, 5, 7, 4, 8, 6, 9, 4, 7, 5, 8, 4, 6, 9, 5].map((len, i) => `M${31.5 + i * 3.25} 71l.55 ${len} .55-${len}Z`),
  ...[[93, 6], [99, 8], [106, 4], [113, 7]].map(([x, len]) => `M${x} 71l2 ${len} 2-${len}Z`),
].join('')
const SCALE = 1.6
export const USER_MESSAGE: ThemeMessageRule = {
  color: '#fff7ec',
  backgroundColor: RED,
  paddingX: 18,
  paddingTop: 16,
  paddingBottom: 42,
  shadow: 'none',
  fill: {
    vector: {
      viewBox: [120, 80],
      size: [120 * SCALE, 80 * SCALE],
      slice: [20, 30, 25, 30],
      paths: [
        { d: BODY, color: RED },
        { d: BODY, strokeWidth: 1, color: GOLD },
        // błękitna fala z tyłu, kremowa zaspa z przodu, sople pod spodem
        { d: BACK_WAVE, color: '#d4e8f5' },
        { d: FRONT_DRIFT, color: SNOW },
        { d: ICICLES, color: ICE },
        // prezent stojący na zaspie w prawym rogu i kupka śniegu przed nim
        { d: 'M101 55h11v8h-11Z', color: '#2a8f50' },
        { d: 'M105.8 55h1.4v8h-1.4ZM101 58.3h11v1.4h-11Z', color: '#f2c14e' },
        { d: 'M99.5 64C101.5 61.2 105.5 61.2 107.5 62.8C109.5 61.2 112.5 61.6 113.8 64Z', color: SNOW },
        // czapki śniegu na złotej ramce, nisko w rogach, żeby tło pod tekstem ich nie ucinało
        { d: 'M3 7.5C3 4 6.5 2 9.5 3C11.5 1.2 14.5 2 15.5 4.6C15.6 7 3 8.6 3 7.5Z', color: SNOW },
        { d: 'M104.5 7C104.5 4 107.5 2 110.5 3.4C113 2 116 4 116 7C116 8.4 104.5 8.8 104.5 7Z', color: SNOW },
      ],
    },
  },
}
