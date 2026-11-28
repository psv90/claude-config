// Świąteczny wygląd panelu: rysunki (SVG) używane zamiast zwykłych, gdy motyw to „swieta”.
// Każda część panelu sama wybiera rysunek; tu są tylko kształty i kolory świąt.

export const XMAS = {
  red: '#D4213D',
  redDark: '#9E1830',
  green: '#2E9E5B',
  greenDark: '#1E6B3C',
  gold: '#F2C14E',
  snow: '#F4F7FB',
  ice: '#BFE3FF',
  coal: '#1F1F1D',
  carrot: '#F08A24',
} as const

// Śnieg w tle: płatki spadają o kilka pikseli na klatkę, każdy w swoim miejscu (bez losowania).
export function snow(w: number, h: number, frame: number, count = 8): string {
  return Array.from({ length: count }, (_, i) => {
    const x = (i * 37 + 11) % w
    const y = ((i * 23 + frame * 3) % (h + 6)) - 3
    const r = i % 3 === 0 ? 1.3 : 0.9
    return `<circle cx="${x}" cy="${y}" r="${r}" fill="${XMAS.snow}" opacity="${i % 2 ? 0.55 : 0.85}"/>`
  }).join('')
}

// Czapka Mikołaja na ikonce mózgu (22 × 20): czerwony stożek zsunięty w bok, biały otok i pompon.
// Przy rozwiniętej notatce pompon świeci na złoto.
export function santaHatOnBrain(isOpen: boolean): string {
  const pompom = isOpen ? XMAS.gold : XMAS.snow
  const glow = isOpen ? `<circle cx="19.5" cy="2.6" r="3.2" fill="${XMAS.gold}" opacity=".35"/>` : ''
  return (
    `<path d="M5 6.2 Q10 -1.5 18.6 2.4 L15.6 6.6 Z" fill="${XMAS.red}"/>` +
    `<rect x="3.6" y="5.2" width="13.8" height="2.6" rx="1.3" fill="${XMAS.snow}"/>` +
    `${glow}<circle cx="19.5" cy="2.6" r="1.8" fill="${pompom}"/>`
  )
}

// Bałwanek zamiast termometru cache (26 × 30). `level` 1 = cały, 0 = stopiony.
// W trakcie pracy macha szalikiem, z upływem czasu się topi (rośnie kałuża), zimny zamarza w lód.
export function snowmanSvg(heat: 'hot' | 'warm' | 'cool' | 'cold' | 'none', leftRatio: number, frame: number): string {
  const level = heat === 'hot' ? 1 : heat === 'cold' || heat === 'none' ? (heat === 'cold' ? 0.35 : 1) : Math.min(1, Math.max(0.35, leftRatio))
  const body = heat === 'cold' ? XMAS.ice : heat === 'none' ? '#C9C7C0' : XMAS.snow
  const bodyR = 5.6 * (0.7 + 0.3 * level)
  const headR = 3.8 * (0.6 + 0.4 * level)
  const baseY = 26 - bodyR
  const headY = baseY - bodyR - headR + 1.2
  const puddle = 1 - level
  const scarfTail = heat === 'hot' ? (frame % 2 ? 'M14 0 l5 2 -1 2.4z' : 'M14 0 l4.4 3.6 -1.6 1.6z') : 'M14 0 l1.6 4.4 -1.8.4z'
  const flakes =
    heat === 'cold'
      ? `<g transform="translate(22 5) rotate(${(frame * 30) % 360})"><path d="M0-3v6M-2.6-1.5l5.2 3M-2.6 1.5l5.2-3" stroke="${XMAS.ice}" stroke-width=".9" stroke-linecap="round"/></g>`
      : ''
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="26" height="30" viewBox="0 0 26 30">` +
    (puddle > 0.05 ? `<ellipse cx="13" cy="27.5" rx="${(4 + puddle * 8).toFixed(1)}" ry="1.6" fill="${XMAS.ice}" opacity=".55"/>` : '') +
    `<circle cx="13" cy="${baseY.toFixed(1)}" r="${bodyR.toFixed(1)}" fill="${body}"/>` +
    `<circle cx="13" cy="${headY.toFixed(1)}" r="${headR.toFixed(1)}" fill="${body}"/>` +
    `<circle cx="11.6" cy="${(headY - 0.6).toFixed(1)}" r=".7" fill="${XMAS.coal}"/><circle cx="14.4" cy="${(headY - 0.6).toFixed(1)}" r=".7" fill="${XMAS.coal}"/>` +
    `<path d="M13 ${(headY + 0.4).toFixed(1)} l3 .6 -3 .6z" fill="${XMAS.carrot}"/>` +
    `<g transform="translate(0 ${(headY + headR - 1).toFixed(1)})"><rect x="9" y="0" width="8" height="1.8" rx=".9" fill="${XMAS.red}"/><path d="${scarfTail}" fill="${XMAS.red}"/></g>` +
    `<circle cx="13" cy="${(baseY - 1.5).toFixed(1)}" r=".6" fill="${XMAS.coal}"/><circle cx="13" cy="${(baseY + 1).toFixed(1)}" r=".6" fill="${XMAS.coal}"/>` +
    flakes +
    `</svg>`
  )
}

// Limit jako bombka (36 × 24, jak zegar limitu): napełnia się kolorem progu od dołu,
// błyszczy, a od 80% kołysze się na zawieszce. Bez danych pusta, przezroczysta.
const LIMIT_COLOR: Record<string, string> = { success: '#4EBA65', warning: '#E3A33A', error: '#E05A4F' }
export function baubleSvg(percent: number | null, color: string, frame: number): string {
  const f = percent === null ? 0 : Math.min(1, Math.max(0, percent / 100))
  const c = LIMIT_COLOR[color] ?? color
  const swing = percent !== null && percent >= 80 ? (frame % 2 ? 9 : -9) : [0, 3, 0, -3][frame % 4]!
  const top = 23 - f * 18
  const id = `bb${Math.round(f * 100)}`
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="36" height="24" viewBox="0 0 36 24">` +
    `<defs><clipPath id="${id}"><circle cx="18" cy="14" r="9"/></clipPath></defs>` +
    `<g transform="rotate(${swing} 18 1)">` +
    `<line x1="18" y1="0" x2="18" y2="3" stroke="${XMAS.gold}" stroke-width=".9"/>` +
    `<circle cx="18" cy="14" r="9" fill="#2A2A28" stroke="#6B6A65" stroke-width=".7"/>` +
    (f > 0 ? `<rect x="9" y="${top.toFixed(1)}" width="18" height="${(23 - top).toFixed(1)}" fill="${c}" clip-path="url(#${id})"/>` : '') +
    `<path d="M11 12.5 q7 -2.5 14 0" stroke="${XMAS.snow}" stroke-width=".8" fill="none" opacity=".5"/>` +
    `<ellipse cx="14.5" cy="10.5" rx="1.6" ry="2.4" fill="#FFFFFF" opacity=".55"/>` +
    `<rect x="15.5" y="3" width="5" height="2.4" rx=".6" fill="${XMAS.gold}"/>` +
    `</g></svg>`
  )
}

// Pikselowa czapka na robocika Claude'a (siatka 13 kolumn, piksel = `u` px): Mikołaja albo elfa.
export function pixelHat(u: number, kind: 'santa' | 'elf'): string {
  const main = kind === 'santa' ? XMAS.red : XMAS.green
  const trim = kind === 'santa' ? XMAS.snow : XMAS.red
  const tip = kind === 'santa' ? XMAS.snow : XMAS.gold
  const p = (x: number, y: number, w: number, h: number, fill: string) => `<rect x="${x * u}" y="${y * u}" width="${w * u}" height="${h * u}" fill="${fill}"/>`
  return p(2, -1, 9, 1, trim) + p(3, -2, 7, 1, main) + p(4, -3, 5, 1, main) + p(6, -4, 3, 1, main) + p(8, -5, 2, 1, main) + p(10, -5, 1, 1, tip)
}

// Prezent: pudełko z krzyżem wstążki i kokardą (lewy górny róg w x, y).
export function gift(x: number, y: number, w: number, box: string, ribbon: string): string {
  const h = w * 0.8
  return (
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1" fill="${box}"/>` +
    `<rect x="${x + w / 2 - 1}" y="${y}" width="2" height="${h}" fill="${ribbon}"/>` +
    `<rect x="${x}" y="${y + h / 2 - 1}" width="${w}" height="2" fill="${ribbon}"/>` +
    `<path d="M${x + w / 2} ${y} q-3 -3.5 -4 -.5z M${x + w / 2} ${y} q3 -3.5 4 -.5z" fill="${ribbon}"/>`
  )
}

// Choinka na mecie (podstawa pnia w x, ground): trzy piętra, gwiazda, lampki.
// Lampki migają; `isLit` (meta osiągnięta) zapala wszystkie naraz.
export function tree(x: number, ground: number, frame: number, isLit: boolean): string {
  const lights = [
    [0, -34],
    [-6, -24],
    [5, -21],
    [-8, -12],
    [7, -10],
    [0, -16],
  ]
  const colors = [XMAS.gold, XMAS.red, '#6AA5E8', XMAS.gold, XMAS.red, '#6AA5E8']
  const dots = lights
    .map(([dx, dy], i) => {
      const on = isLit || (i + frame) % 3 === 0
      return `<circle cx="${x + dx!}" cy="${ground + dy!}" r="1.5" fill="${on ? colors[i] : '#3D3D3A'}"/>`
    })
    .join('')
  return (
    `<rect x="${x - 2}" y="${ground - 6}" width="4" height="6" fill="#7A4B2A"/>` +
    `<path d="M${x} ${ground - 40} l11 15 h-4 l8 11 h-5 l7 9 h-34 l7 -9 h-5 l8 -11 h-4z" fill="${XMAS.green}"/>` +
    dots +
    `<path d="M${x} ${ground - 47} l1.6 3.4 3.6.4 -2.7 2.4 .8 3.6 -3.3-1.9 -3.3 1.9 .8-3.6 -2.7-2.4 3.6-.4z" fill="${XMAS.gold}"${isLit && frame % 2 ? ' opacity=".7"' : ''}/>`
  )
}

// Drogowskaz „Co dalej?” jako cukrowa laska: słup w biało-czerwone paski z hakiem, a strzałki to
// zawieszki prezentowe (czerwone i zielone na złotym sznurku). Zaznaczona zawieszka świeci złotem.
export const CANE_W = 36
export const CANE_H = 62
const WAVE = [-1, 0, 1, 0]
export function caneSignSvg(count: number, picked: number[], frame: number): string {
  const any = picked.length > 0
  const stripes = Array.from({ length: 10 }, (_, i) => `<path d="M19 ${8 + i * 5.4} l3.5 -2.6 v2.8 l-3.5 2.6z" fill="${XMAS.red}"/>`).join('')
  const tags = Array.from({ length: Math.min(3, Math.max(1, count)) }, (_, i) => {
    const y = 9 + i * 15
    const isPicked = picked.includes(i)
    const swing = WAVE[(frame + i) % 4]! * (isPicked || !any ? 4 : 1.5)
    const fill = isPicked ? XMAS.gold : i % 2 ? XMAS.green : XMAS.red
    const mark = isPicked
      ? `<text x="33" y="${y + 8}" font-family="system-ui,sans-serif" font-size="8.5" font-weight="700" text-anchor="middle" fill="${XMAS.redDark}">✓</text>`
      : `<text x="33" y="${y + 8}" font-family="Georgia,serif" font-size="8.5" font-weight="700" text-anchor="middle" fill="#FFFFFF">?</text>`
    return (
      `<g transform="rotate(${swing} 22.5 ${y})"${any && !isPicked ? ' opacity=".55"' : ''}>` +
      `<line x1="22.5" y1="${y}" x2="26" y2="${y + 3}" stroke="${XMAS.gold}" stroke-width=".9"/>` +
      `<path d="M26 ${y + 1}h12l3 4 -3 4h-12z" fill="${fill}"/><circle cx="28" cy="${y + 5}" r=".9" fill="#FFFFFF"/>${mark}</g>`
    )
  }).join('')
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${CANE_W}" height="${CANE_H}" viewBox="14 0 ${CANE_W} ${CANE_H}">` +
    // Całość przesunięta o 6 w prawo: hak laski zakręca w lewo aż do x ≈ 9, a rysunek zaczyna się na x 14.
    `<g transform="translate(6 0)">` +
    `<path d="M20.75 60 V7 a5 5 0 0 0 -10 0" stroke="${XMAS.snow}" stroke-width="3.6" fill="none" stroke-linecap="round"/>` +
    `<path d="M15.3 3.2 a5 5 0 0 1 3.4 -1.1" stroke="${XMAS.red}" stroke-width="3.6" fill="none"/>` +
    stripes +
    tags +
    `<ellipse cx="21" cy="60.5" rx="7" ry="1.3" fill="${XMAS.snow}" opacity=".5"/></g></svg>`
  )
}

// ---------- Tło panelu (kierunek A „Klasyczne święta”) ----------

// Girlanda przybita gwoździami: trzy zwisające łuki z lampkami, na końcach i między łukami złote gwoździe.
// Rysunek rozciąga się na szerokość panelu (bez przycinania), więc oba końce zawsze trafiają na gwóźdź.
export const GARLAND_H = 48
export function garlandSvg(): string {
  const nails = [8, 120, 240, 352]
  const swags = nails.slice(0, -1).map((x, i) => `M${x} 12 Q ${(x + nails[i + 1]!) / 2} 44 ${nails[i + 1]} 12`).join(' ')
  const colors = ['#ff5a5a', '#ffd25a', '#5ad98a']
  // Lampki na każdym łuku: punkty krzywej przy t = 0.2 … 0.8.
  const bulbs = nails.slice(0, -1).flatMap((x0, s) => {
    const x2 = nails[s + 1]!
    const cx = (x0 + x2) / 2
    return [0.2, 0.4, 0.6, 0.8].map((t, k) => {
      const x = (1 - t) ** 2 * x0 + 2 * (1 - t) * t * cx + t * t * x2
      const y = (1 - t) ** 2 * 12 + 2 * (1 - t) * t * 44 + t * t * 12
      const i = s * 4 + k
      return `<circle class="b${i % 3}" cx="${x.toFixed(1)}" cy="${(y + 5).toFixed(1)}" r="4.2" fill="${colors[i % 3]}"/>`
    })
  }).join('')
  const nail = (x: number) =>
    `<circle cx="${x}" cy="12" r="5" fill="#8a6a2a"/><circle cx="${x}" cy="12" r="3.6" fill="#e6c46c"/><circle cx="${x - 1.1}" cy="10.9" r="1.1" fill="#fff6d8"/>`
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="${GARLAND_H}" viewBox="0 0 360 ${GARLAND_H}" preserveAspectRatio="none">` +
    `<style>.b0,.b1,.b2{animation:glow 3.2s ease-in-out infinite}.b1{animation-delay:-1.6s}.b2{animation-delay:-.8s}@keyframes glow{0%,100%{opacity:1}50%{opacity:.55}}</style>` +
    `<path d="${swags}" fill="none" stroke="#1f6b3c" stroke-width="9" stroke-linecap="round"/>` +
    `<path d="${swags}" fill="none" stroke="#2e8f55" stroke-width="4" stroke-dasharray="2 5" stroke-linecap="round"/>` +
    `<path d="${swags}" fill="none" stroke="#d9b25a" stroke-width="1" opacity=".8"/>` +
    bulbs +
    nails.map(nail).join('') +
    `</svg>`
  )
}

// Bitwa na śnieżki na dole panelu: dzieci stoją przy lewym i prawym brzegu paska i rzucają na zmianę.
// Rysunek nie ma viewBox, więc jednostki to piksele panelu: prawe dziecko jest przypięte do prawego brzegu
// (zagnieżdżone svg na x = 100%), a śnieżka leci łukiem przez całą szerokość (cx od lewego do prawego dziecka).
// Cykl trwa 8 sekund, każdy lot 3 sekundy.
export const SNOWBALL_H = 84
const KID_X = 34
const kid = (coat: string, hat: string, scarf: string, dir: 1 | -1, cls: string) => {
  const x = 0
  return (
    `<g class="${cls}">` +
    `<rect x="${x - 7}" y="72" width="5" height="5" rx="1.5" fill="#3b2a20"/><rect x="${x + 2}" y="72" width="5" height="5" rx="1.5" fill="#3b2a20"/>` +
    `<path d="M${x - 9} 73 Q${x - 10} 52 ${x} 49 Q${x + 10} 52 ${x + 9} 73 Z" fill="${coat}"/>` +
    `<path d="M${x - 8} 53 H${x + 8}" stroke="${scarf}" stroke-width="3.2" stroke-linecap="round"/>` +
    `<path d="M${x + dir * 4} 53 l${dir * 3} 7" stroke="${scarf}" stroke-width="2.6" stroke-linecap="round"/>` +
    `<circle cx="${x}" cy="42" r="7" fill="#f2c9a5"/>` +
    `<circle cx="${x + dir * 2.4}" cy="41" r=".9" fill="#2a1a10"/><circle cx="${x + dir * 5}" cy="41" r=".9" fill="#2a1a10"/>` +
    `<circle cx="${x + dir * 4}" cy="44.6" r="1.4" fill="#f08a8a" opacity=".7"/>` +
    `<path d="M${x - 7.5} 40 Q${x} 29 ${x + 7.5} 40 Z" fill="${hat}"/><rect x="${x - 8}" y="38.5" width="16" height="3" rx="1.5" fill="#fbf3dc"/>` +
    `<circle cx="${x - dir * 2}" cy="31" r="2.6" fill="#fbf3dc"/>` +
    `<g class="${cls}-arm"><path d="M${x + dir * 7} 52 l${dir * 9} -9" stroke="${coat}" stroke-width="4.2" stroke-linecap="round"/><circle cx="${x + dir * 16}" cy="43" r="2.4" fill="#f2c9a5"/></g>` +
    `<circle cx="${x - dir * 18}" cy="75" r="3" fill="#ffffff"/><circle cx="${x - dir * 13}" cy="75.5" r="2.6" fill="#f4eedd"/><circle cx="${x - dir * 15.5}" cy="72" r="2.4" fill="#ffffff"/>` +
    `</g>`
  )
}
// Łuk lotu: cy w kolejnych punktach drogi (0 … 1), cx przesuwa się równo od dziecka do dziecka.
const ARC = [44, 30, 20, 14, 12, 14, 20, 30, 44]
const flight = (name: string, from: string, to: string, start: number, end: number) => {
  const step = (end - start) / (ARC.length - 1)
  const frames = ARC.map((cy, i) => {
    const t = i / (ARC.length - 1)
    return `${(start + i * step).toFixed(1)}%{cx:calc(${from} + (${to} - ${from}) * ${t.toFixed(3)});cy:${cy}px;opacity:1}`
  }).join('')
  return `@keyframes ${name}{0%,${(start - 0.5).toFixed(1)}%{cx:${from};cy:44px;opacity:0}${frames}${(end + 0.5).toFixed(1)}%,100%{cx:${to};cy:44px;opacity:0}}`
}
export function snowballFightSvg(): string {
  const left = `${KID_X + 16}px`
  const right = `calc(100% - ${KID_X + 16}px)`
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="${SNOWBALL_H}">` +
    `<style>` +
    `.ka-arm{transform-origin:7px 52px;animation:throwA 8s ease-in-out infinite}` +
    `.kb-arm{transform-origin:-7px 52px;animation:throwB 8s ease-in-out infinite}` +
    `@keyframes throwA{0%,2%{transform:rotate(55deg)}7%{transform:rotate(-20deg)}14%,100%{transform:rotate(0)}}` +
    `@keyframes throwB{0%,50%,52%{transform:rotate(-55deg)}57%{transform:rotate(20deg)}64%,100%{transform:rotate(0)}}` +
    `.ballA{animation:flyA 8s linear infinite}.ballB{animation:flyB 8s linear infinite}` +
    flight('flyA', left, right, 6, 44) +
    flight('flyB', right, left, 56, 94) +
    `.puffB{transform-origin:-14px 44px;animation:puffB 8s ease-out infinite;opacity:0}.puffA{transform-origin:14px 44px;animation:puffA 8s ease-out infinite;opacity:0}` +
    `@keyframes puffB{0%,43%{opacity:0;transform:scale(.4)}45%{opacity:1}52%,100%{opacity:0;transform:scale(1.5)}}` +
    `@keyframes puffA{0%,93%{opacity:0;transform:scale(.4)}95%{opacity:1}100%{opacity:0;transform:scale(1.5)}}` +
    `.kb{animation:hitB 8s ease-in-out infinite}.ka{animation:hitA 8s ease-in-out infinite}` +
    `@keyframes hitB{0%,44%,54%,100%{transform:translateX(0)}47%{transform:translateX(3px)}}` +
    `@keyframes hitA{0%,94%,100%{transform:translateX(0)}97%{transform:translateX(-3px)}}` +
    `@media (prefers-reduced-motion:reduce){*{animation:none!important}}` +
    `</style>` +
    // zaspa przez całą szerokość paska
    `<rect x="0" y="76" width="100%" height="${SNOWBALL_H - 76}" fill="#fbf3dc"/>` +
    `<rect x="0" y="76" width="100%" height="1.4" fill="#ffffff" opacity=".8"/>` +
    `<g transform="translate(${KID_X} 0)">${kid('#c8202f', '#2a8f50', '#f2c14e', 1, 'ka')}` +
    `<g class="puffA" fill="#ffffff"><circle cx="14" cy="40" r="1.8"/><circle cx="19" cy="45" r="1.5"/><circle cx="10" cy="46" r="1.3"/><circle cx="16" cy="49" r="1.2"/></g></g>` +
    `<svg x="100%" y="0" width="1" height="${SNOWBALL_H}" overflow="visible"><g transform="translate(-${KID_X} 0)">${kid('#2c6fd1', '#d4213d', '#ffffff', -1, 'kb')}` +
    `<g class="puffB" fill="#ffffff"><circle cx="-14" cy="40" r="1.8"/><circle cx="-19" cy="45" r="1.5"/><circle cx="-10" cy="46" r="1.3"/><circle cx="-16" cy="49" r="1.2"/></g></g></svg>` +
    // Bez animacji (obrazek stoi) jedna śnieżka wisi w połowie lotu, żeby zawsze było ją widać.
    `<circle class="ballA" cx="50%" cy="12" r="3.6" fill="#ffffff" stroke="#d7e3ee" stroke-width=".6"/>` +
    `<circle class="ballB" cx="50%" cy="12" r="3.6" fill="#ffffff" stroke="#d7e3ee" stroke-width=".6" opacity="0"/>` +
    `</svg>`
  )
}

// Karta sekcji na świątecznym tle: ciemna zieleń i złota ramka.
export const CARD = { backgroundColor: '#0b1d15', borderStyle: 'round', borderColor: '#8a7440' } as const
