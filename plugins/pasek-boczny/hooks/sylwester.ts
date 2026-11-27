// Sylwestrowy wygląd panelu: rysunki (SVG) używane zamiast zwykłych, gdy motyw to „sylwester”.
// Złoto, czerń i srebro, konfetti, szampan, fajerwerki i zegar wybijający północ.

export const NYE = {
  gold: '#F2C14E',
  goldDark: '#B8892A',
  silver: '#C9CED6',
  black: '#1A1A1C',
  glass: '#E8F1F7',
  champagne: '#F6D77A',
  bubble: '#FFF6D6',
} as const
const CONFETTI = ['#F2C14E', '#E05A8A', '#4FB8E8', '#7BD389', '#C9CED6', '#B48CF2']

// Konfetti w tle: kolorowe paski spadają i obracają się, każdy w swoim miejscu (bez losowania).
export function confetti(w: number, h: number, frame: number, count = 10): string {
  return Array.from({ length: count }, (_, i) => {
    const x = (i * 41 + 7) % w
    const y = ((i * 29 + frame * 4) % (h + 6)) - 3
    const rot = (i * 47 + frame * 35) % 360
    return `<rect x="${x}" y="${y}" width="2.6" height="1.2" fill="${CONFETTI[i % CONFETTI.length]}" transform="rotate(${rot} ${x + 1.3} ${y + 0.6})"/>`
  }).join('')
}

// Fajerwerk: rozbłysk z promieni, który rośnie z kolejnymi klatkami i gaśnie (faza 0-3).
export function firework(cx: number, cy: number, phase: number, color: string, size = 8): string {
  if (phase === 0) return `<circle cx="${cx}" cy="${cy + size}" r="1" fill="${NYE.gold}"/>`
  const r = (size * phase) / 3
  const rays = Array.from({ length: 8 }, (_, i) => {
    const a = (i * Math.PI) / 4
    const x1 = cx + Math.cos(a) * r * 0.45
    const y1 = cy + Math.sin(a) * r * 0.45
    const x2 = cx + Math.cos(a) * r
    const y2 = cy + Math.sin(a) * r
    return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${color}" stroke-width="1.2" stroke-linecap="round"/>`
  }).join('')
  return `<g opacity="${phase === 3 ? 0.55 : 1}">${rays}<circle cx="${cx}" cy="${cy}" r="1" fill="#FFFFFF"/></g>`
}

// Nad ikonką mózgu (22 × 20) wybucha mały złoty fajerwerk, obok spada konfetti; przy rozwiniętej
// notatce fajerwerk jest większy i ma drugi, różowy rozbłysk.
export function fireworkOnBrain(isOpen: boolean): string {
  const ray = (cx: number, cy: number, r: number, c: string) =>
    Array.from({ length: 8 }, (_, i) => {
      const a = (i * Math.PI) / 4
      return `<line x1="${(cx + Math.cos(a) * r * 0.4).toFixed(1)}" y1="${(cy + Math.sin(a) * r * 0.4).toFixed(1)}" x2="${(cx + Math.cos(a) * r).toFixed(1)}" y2="${(cy + Math.sin(a) * r).toFixed(1)}" stroke="${c}" stroke-width=".8" stroke-linecap="round"/>`
    }).join('')
  return (
    ray(17.5, 1.6, isOpen ? 3.6 : 2.8, NYE.gold) +
    (isOpen ? ray(4, 1.2, 2.2, '#E05A8A') : '') +
    `<rect x="3" y="1" width="1.6" height=".8" fill="#E05A8A" transform="rotate(30 3.8 1.4)"/>` +
    `<rect x="7.5" y="0" width="1.6" height=".8" fill="#4FB8E8" transform="rotate(-20 8.3 .4)"/>`
  )
}

// Kieliszek szampana zamiast termometru cache (26 × 30): pełny, gdy cache świeży, z czasem ubywa,
// przy pracy bąbelki musują szybciej; zimny cache to pusty, przewrócony kieliszek.
export function champagneSvg(heat: 'hot' | 'warm' | 'cool' | 'cold' | 'none', leftRatio: number, frame: number): string {
  const head = `<svg xmlns="http://www.w3.org/2000/svg" width="26" height="30" viewBox="0 0 26 30">`
  if (heat === 'cold') {
    return (
      head +
      `<g transform="rotate(80 13 22)"><path d="M7 4 h12 l-2 10 q-4 3 -8 0z" fill="none" stroke="${NYE.glass}" stroke-width="1"/>` +
      `<line x1="13" y1="15.5" x2="13" y2="24" stroke="${NYE.glass}" stroke-width="1"/><line x1="9" y1="24.5" x2="17" y2="24.5" stroke="${NYE.glass}" stroke-width="1.2"/></g>` +
      `<ellipse cx="7" cy="27.5" rx="5" ry="1.2" fill="${NYE.champagne}" opacity=".45"/></svg>`
    )
  }
  const level = heat === 'hot' || heat === 'none' ? 1 : Math.min(1, Math.max(0.15, leftRatio))
  const top = 14 - 9 * level
  const isLive = heat !== 'none'
  const speed = heat === 'hot' ? 3 : 1
  const bubbles = isLive
    ? [9, 13, 16]
        .map((x, i) => {
          const y = 13 - ((frame * speed + i * 3) % Math.max(1, Math.round(13 - top)))
          return y > top ? `<circle cx="${x}" cy="${y}" r=".8" fill="${NYE.bubble}"/>` : ''
        })
        .join('')
    : ''
  return (
    head +
    `<defs><clipPath id="cg"><path d="M7 4 h12 l-2 10 q-4 3 -8 0z"/></clipPath></defs>` +
    `<rect x="6" y="${top.toFixed(1)}" width="14" height="${(16 - top).toFixed(1)}" fill="${isLive ? NYE.champagne : '#8F8D86'}" clip-path="url(#cg)"/>` +
    bubbles +
    `<path d="M7 4 h12 l-2 10 q-4 3 -8 0z" fill="none" stroke="${NYE.glass}" stroke-width="1"/>` +
    `<line x1="13" y1="15.5" x2="13" y2="25" stroke="${NYE.glass}" stroke-width="1"/>` +
    `<line x1="8.5" y1="25.5" x2="17.5" y2="25.5" stroke="${NYE.glass}" stroke-width="1.3" stroke-linecap="round"/>` +
    `</svg>`
  )
}

// Limit jako start rakiety (36 × 24): z ziemi wylatuje iskra ze smugą na wysokość zużycia limitu
// i tam wybucha w kolorze progu. Cykl 4 klatek: dwie klatki lotu, rozbłysk, gaśnięcie; im wyższy
// limit, tym wyżej i większy wybuch. Bez danych na ziemi czeka sama iskra.
const LIMIT_COLOR: Record<string, string> = { success: '#4EBA65', warning: '#E3A33A', error: '#E05A4F' }
export function launchSvg(percent: number | null, color: string, frame: number): string {
  const head = `<svg xmlns="http://www.w3.org/2000/svg" width="36" height="24" viewBox="0 0 36 24">`
  const ground = `<path d="M8 22 h20" stroke="#4A4A47" stroke-width="1" stroke-dasharray="1 2"/>`
  if (percent === null) return `${head}${ground}<circle cx="18" cy="21" r="1" fill="#6B6A65"/></svg>`
  const f = Math.min(1, Math.max(0, percent / 100))
  const c = LIMIT_COLOR[color] ?? color
  const top = 21 - f * 17
  const k = frame % 4
  if (k < 2) {
    const y = 21 - (k + 1) * ((21 - top) / 2)
    return (
      head +
      ground +
      `<line x1="18" y1="22" x2="18" y2="${y.toFixed(1)}" stroke="${NYE.gold}" stroke-width=".8" opacity=".6" stroke-dasharray="1.2 1"/>` +
      `<circle cx="18" cy="${y.toFixed(1)}" r="1.3" fill="#FFFFFF"/></svg>`
    )
  }
  const r = 3 + f * 6 + (k === 3 ? 1.5 : 0)
  const rays = Array.from({ length: 10 }, (_, i) => {
    const a = (i / 10) * Math.PI * 2
    return `<line x1="${(18 + Math.cos(a) * r * 0.35).toFixed(1)}" y1="${(top + Math.sin(a) * r * 0.35).toFixed(1)}" x2="${(18 + Math.cos(a) * r).toFixed(1)}" y2="${(top + Math.sin(a) * r).toFixed(1)}" stroke="${c}" stroke-width="1.2" stroke-linecap="round"/>`
  }).join('')
  return `${head}${ground}<g opacity="${k === 3 ? 0.55 : 1}">${rays}<circle cx="18" cy="${top.toFixed(1)}" r="1.2" fill="#FFFFFF"/></g></svg>`
}

// Pikselowa imprezowa czapeczka (stożek w złote i srebrne paski z pomponem), piksel = `u` px.
export function partyHat(u: number): string {
  const p = (x: number, y: number, w: number, h: number, fill: string) => `<rect x="${x * u}" y="${y * u}" width="${w * u}" height="${h * u}" fill="${fill}"/>`
  return p(4, -1, 5, 1, NYE.gold) + p(4.5, -2, 4, 1, NYE.silver) + p(5, -3, 3, 1, NYE.gold) + p(5.5, -4, 2, 1, NYE.silver) + p(6, -5, 1, 1, '#E05A8A')
}

// Zegar na mecie: tarcza na słupku, wskazówki zbliżają się do 12 razem z postępem.
// Na mecie (północ) obie stoją na 12, a nad zegarem wybuchają fajerwerki.
export function midnightClock(x: number, ground: number, ratio: number, frame: number, isMidnight: boolean): string {
  const cy = ground - 30
  const minutes = isMidnight ? 0 : Math.round((1 - Math.min(1, Math.max(0, ratio))) * 45)
  const mA = (-minutes * 6 * Math.PI) / 180 - Math.PI / 2
  const hA = (-(minutes / 60) * 30 * Math.PI) / 180 - Math.PI / 2
  const hand = (a: number, len: number, w: number) =>
    `<line x1="${x}" y1="${cy}" x2="${(x + Math.cos(a) * len).toFixed(1)}" y2="${(cy + Math.sin(a) * len).toFixed(1)}" stroke="${NYE.black}" stroke-width="${w}" stroke-linecap="round"/>`
  const ticks = Array.from({ length: 12 }, (_, i) => {
    const a = (i * Math.PI) / 6
    return `<circle cx="${(x + Math.cos(a) * 8.2).toFixed(1)}" cy="${(cy + Math.sin(a) * 8.2).toFixed(1)}" r="${i % 3 === 0 ? 0.9 : 0.5}" fill="${NYE.black}"/>`
  }).join('')
  const bursts = isMidnight
    ? firework(x - 10, cy - 18, (frame % 4) as 0 | 1 | 2 | 3, '#E05A8A', 7) + firework(x + 9, cy - 22, ((frame + 2) % 4) as 0 | 1 | 2 | 3, '#4FB8E8', 6)
    : ''
  return (
    `<rect x="${x - 1}" y="${cy + 10}" width="2" height="${ground - cy - 10}" fill="${NYE.silver}"/>` +
    `<circle cx="${x}" cy="${cy}" r="10.5" fill="${NYE.gold}"/><circle cx="${x}" cy="${cy}" r="9.5" fill="#FFF8E7"/>` +
    ticks +
    hand(hA, 5, 1.6) +
    hand(mA, 7.5, 1) +
    `<circle cx="${x}" cy="${cy}" r="1" fill="${NYE.goldDark}"/>` +
    bursts
  )
}

// Zimne ognie w rączce: pręt i iskry rozsypujące się co klatkę inaczej.
export function sparkler(x: number, y: number, frame: number): string {
  const sparks = Array.from({ length: 6 }, (_, i) => {
    const a = ((i * 60 + frame * 25) * Math.PI) / 180
    const r = 2 + ((i + frame) % 3) * 1.4
    return `<circle cx="${(x + Math.cos(a) * r).toFixed(1)}" cy="${(y + Math.sin(a) * r).toFixed(1)}" r=".7" fill="${i % 2 ? NYE.gold : '#FFFFFF'}"/>`
  }).join('')
  return `<line x1="${x}" y1="${y}" x2="${x - 4}" y2="${y + 7}" stroke="${NYE.silver}" stroke-width=".9"/>${sparks}`
}

// Kieliszek do toastu (mały, do rączki agenta): `level` 0-1 szampana, `isSpilled` przewrócony z kałużą.
export function smallGlass(x: number, y: number, level: number, isSpilled = false): string {
  const glass =
    `<path d="M${x} ${y} h6 l-1 5 q-2 1.6 -4 0z" fill="none" stroke="${NYE.glass}" stroke-width=".8"/>` +
    (level > 0 ? `<path d="M${x + 0.6} ${y + 5 - 4 * level} h${4.8 - (1 - level)} l-.6 ${4 * level - 0.6} q-1.8 1.2 -3.6 0z" fill="${NYE.champagne}"/>` : '') +
    `<line x1="${x + 3}" y1="${y + 6}" x2="${x + 3}" y2="${y + 9}" stroke="${NYE.glass}" stroke-width=".8"/>` +
    `<line x1="${x + 1}" y1="${y + 9.4}" x2="${x + 5}" y2="${y + 9.4}" stroke="${NYE.glass}" stroke-width=".9"/>`
  return isSpilled
    ? `<g transform="rotate(95 ${x + 3} ${y + 9})">${glass}</g><ellipse cx="${x + 10}" cy="${y + 10}" rx="5" ry="1" fill="${NYE.champagne}" opacity=".6"/>`
    : glass
}

// Drogowskaz „Co dalej?” na Sylwestra: srebrny słup z iskrzącymi zimnymi ogniami na czubku,
// strzałki w kolorach złotym, różowym i niebieskim; zaznaczona robi się zielona z ptaszkiem.
export const SPARK_SIGN_W = 36
export const SPARK_SIGN_H = 62
const WAVE = [-1, 0, 1, 0]
const ARROW = [NYE.gold, '#E05A8A', '#4FB8E8']
export function sparkSignSvg(count: number, picked: number[], frame: number): string {
  const any = picked.length > 0
  const sparks = Array.from({ length: 6 }, (_, i) => {
    const a = ((i * 60 + frame * 25) * Math.PI) / 180
    const r = 2 + ((i + frame) % 3) * 1.3
    return `<circle cx="${(21.25 + Math.cos(a) * r).toFixed(1)}" cy="${(3 + Math.sin(a) * r).toFixed(1)}" r=".7" fill="${i % 2 ? NYE.gold : '#FFFFFF'}"/>`
  }).join('')
  const arrows = Array.from({ length: Math.min(3, Math.max(1, count)) }, (_, i) => {
    const y = 8 + i * 15
    const isPicked = picked.includes(i)
    const dx = isPicked || !any ? (WAVE[(frame + i) % 4]! + 1) * 1.2 : 0
    const mark = isPicked
      ? `<text x="32" y="${y + 7.6}" font-family="system-ui,sans-serif" font-size="8.5" font-weight="700" text-anchor="middle" fill="#FFFFFF">✓</text>`
      : `<text x="32" y="${y + 7.6}" font-family="Georgia,serif" font-size="8.5" font-weight="700" text-anchor="middle" fill="${NYE.black}">?</text>`
    return (
      `<g transform="translate(${dx.toFixed(1)} 0)"${any && !isPicked ? ' opacity=".55"' : ''}>` +
      `<path d="M23 ${y}h17l4.5 4.5L40 ${y + 9}H23z" fill="${isPicked ? '#4EBA65' : ARROW[i]}"/>${mark}</g>`
    )
  }).join('')
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${SPARK_SIGN_W}" height="${SPARK_SIGN_H}" viewBox="14 0 ${SPARK_SIGN_W} ${SPARK_SIGN_H}">` +
    `<rect x="20" y="5" width="2.5" height="55" rx="1" fill="${NYE.silver}"/>` +
    sparks +
    arrows +
    `<ellipse cx="21.5" cy="60.5" rx="7" ry="1.3" fill="#3A3A37"/></svg>`
  )
}
