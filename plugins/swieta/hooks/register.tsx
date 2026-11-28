import type { Register, ThemeSetArgs } from 'claude-code'

import { TREE, TREE_PAL } from './choinka.js'
import { makeColors } from './make-colors.js'
import { BAUBLE, HOHOHO, USER_MESSAGE, withoutMarker } from './ozdoby'

// Zimowa noc: ciemna zieleń świerku, kremowy tekst, czerwień i złoto.
const { theme, problems } = makeColors({
  label: 'Święta',
  only: 'dark',
  roles: { accent: '#d64545', danger: '#e0564f', success: '#4caf6e', warning: '#e0b04a', pro: '#a98ad6' },
  dark: {
    gray: {
      anchors: {
        'surface-0': '#0c1a14',
        'surface-1': '#11231b',
        'surface-2': '#152a21',
        'surface-3': '#1a3127',
        'text-primary': '#f6efe2',
        'text-secondary': '#dcd2bf',
        'text-muted': '#b9ae99',
      },
    },
  },
})

// Prosty generator liczb z ziarnem, żeby scena była zawsze taka sama.
function seeded(seed: number): () => number {
  let s = seed
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

const W = 1600
const H = 900

// ---------- Pixel art: każdy obrazek to siatka znaków, znak = kolor ----------

const PAL: Record<string, string> = {
  K: '#1b1b1b', R: '#d32f2f', r: '#8e1b1b', W: '#f5f5f5', w: '#c9d3da',
  S: '#f2c9a5', s: '#e8998a', E: '#2a1a10', G: '#f3c84b', B: '#8a5a3b',
  b: '#5e3b23', T: '#c9a27a', A: '#d8b88a', g: '#2e7d32', L: '#43a047',
  U: '#1e88e5', Y: '#f9a825', P: '#8e24aa', N: '#2c3e66', O: '#f57c00',
  M: '#fbf3dc', m: '#e6dbb8',
}

const P = 4 // rozmiar jednego piksela w jednostkach sceny
const snap = (v: number) => Math.round(v / P) * P

// Rysuje siatkę jako jedną ścieżkę na kolor. (x, y) to środek dołu obrazka.
function sprite(grid: readonly string[], x: number, y: number, scale = P, over: Record<string, string> = {}, cls = ''): string {
  const w = Math.max(...grid.map(row => row.length))
  const runs: Record<string, string> = {}
  grid.forEach((row, ry) => {
    let cx = 0
    while (cx < row.length) {
      const ch = row[cx]
      let len = 1
      while (row[cx + len] === ch) len++
      if (ch !== '.' && ch !== ' ') {
        runs[ch] = (runs[ch] ?? '') + `M${cx} ${ry}h${len}v1h-${len}z`
      }
      cx += len
    }
  })
  const left = snap(x - (w * scale) / 2)
  const top = snap(y - grid.length * scale)
  let paths = ''
  for (const ch of Object.keys(runs)) {
    paths += `<path d="${runs[ch]}" fill="${over[ch] ?? PAL[ch] ?? '#ff00ff'}"/>`
  }
  const body = `<g transform="translate(${left} ${top}) scale(${scale})">${paths}</g>`
  // Animacja idzie na zewnętrzną grupę, żeby nie nadpisała położenia.
  return cls ? `<g class="${cls}">${body}</g>` : body
}

// ---------- Obrazki ----------

const SANTA = [
  '...........WW..',
  '........RRRWW..',
  '......RRRRR....',
  '.....RRRRRR..KK',
  '....WWWWWWWW.KK',
  '....SSSSSSSS.RR',
  '....SESSSSES.RR',
  '....SSSssSSS.RR',
  '...WWSSSSSSWWRR',
  '...WWWWWWWWWWR.',
  '...WWWWWWWWWW..',
  '..RRWWWWWWWWR..',
  '.RRRRRWWWWRRR..',
  '.RRRRRRRWRRRR..',
  '.RR.RRRRWRRRR..',
  '.KK.KKKKGKKKK..',
  '....RRRRWRRRR..',
  '....WWWWWWWWW..',
  '....rrrrrrrrr..',
  '....rrrr.rrrr..',
  '....rrrr.rrrr..',
  '...KKKKK.KKKKK.',
  '...KKKKK.KKKKK.',
]

const SACK = [
  '...LGL...',
  '...LGL...',
  '..bbbbb..',
  '...BBB...',
  '..BBBBB..',
  '.BBBBBBB.',
  'BBBBBBBBB',
  'BBBBBBBBB',
  'BBBBBBBBB',
  '.BBBBBBB.',
]

const ELF = [
  '.......G....',
  '......RR....',
  '.....RRR....',
  '....RRRR....',
  '...RRRRRR...',
  '...WWWWWW...',
  'S..SSSSSS..S',
  '.SSSESSESSS.',
  '...SSSSSS...',
  '...SSsSSS..S',
  '..gggggggg.g',
  '.ggggggggggg',
  'S.ggggggggg.',
  '..bbbbGbbb..',
  '..gggggggg..',
  '.g.g.g.g.g..',
  '...WR..WR...',
  '...RW..RW...',
  '..gg...gg...',
]

const KID = [
  '....W.....',
  '..HHHHH...',
  '.HHHHHHH..',
  '.SSSSSSS..',
  '.SESSSES.S',
  '.sSSSSSs.C',
  '..SSSSS..C',
  '.RRRRRRRCC',
  'CCCCCCRCC.',
  'CCCCCCRCC.',
  'SCCCCCCC..',
  '.CCCCCCC..',
  '.NNN.NNN..',
  '.NNN.NNN..',
  'bbbb.bbbb.',
]

// Dwoje dzieci na sankach, jadą w lewo.
const SLED = [
  '.....W.......W....',
  '...HHHHH...JJJJJ..',
  '..HHHHHHH.JJJJJJJ.',
  '..SSSSSSS.SSSSSSS.',
  '..SESSSES.SESSSES.',
  '..SSSSSSS.SSSSSSS.',
  '.RRRRRRRRRRRRRRRR.',
  '.CCCCCCCCDDDDDDDD.',
  'SCCCCCCCCDDDDDDDD.',
  'NNNNNNNNNDDDDDDDD.',
  'bbNNNNNNNNNNNNNN..',
  'ZZZZZZZZZZZZZZZZZZ',
  '.zzzzzzzzzzzzzzzzz',
  'K..K..........K...',
  '.KKKKKKKKKKKKKKKKK',
]

const SNOWMAN = [
  '...KKKKK....',
  '...KKKKK....',
  '...KKKKK....',
  '..KKKKKKK...',
  '...WWWWW....',
  '..WWEWEWW...',
  '..WWWWOOOO..',
  '..WWWWWWw...',
  '...UUUUU....',
  'b.WWWWWWw..b',
  '.bWWWKWWWwb.',
  '..WWWWWWWw..',
  '..WWWKWWWw..',
  '...WWWWWw...',
  '..WWWWWWWw..',
  '.WWWWWWWWWw.',
  'WWWWWWWWWWww',
  'WWWWWWWWWWww',
  '.WWWWWWWWWw.',
  '..WWWWWWww..',
]

const REINDEER = [
  '..A..A............',
  '..AA.AA...........',
  '...AAA............',
  '...bBBb...........',
  '..BBEBB...........',
  'KBBBBBB...........',
  '.TTBBB............',
  '....BBB...........',
  '....BBBB..........',
  '....BBBBBBBBBBBB.W',
  '.....RBBBBBBBBBBBW',
  '.....GTTTTTTTTBBB.',
  '.....BBBBBBBBBBB..',
  '...BBB.B.....BB.BB',
  '..BB....B...B....B',
  '.b.......b.b......',
]

const SLEIGH = [
  '...........bbb........',
  '....GRG...bBBBb..YUY..',
  '....RRR..bBBBBBb.UUU..',
  '..LGLRRR.BBBBBBB.UUU..',
  '..GGGRRR.BBBBBBB.UUU..',
  '..LGL....BBBBBBB......',
  'GGRRRRRRRRRRRRRRRRRRRG',
  'RRRRRRRRRRRRRRRRRRRRRR',
  '.RRGRRRRGRRRRGRRRRGRRR',
  '..RRRRRRRRRRRRRRRRRRR.',
  'G..G....G......G....G.',
  'GGGGGGGGGGGGGGGGGGGGGG',
]

const HOUSE = [
  '.....................WWW......',
  '.....................XXX......',
  '..............W......XXX......',
  '.............WWW.....XXX......',
  '............WWrWW....XXX......',
  '...........WWrrrWW...XXX......',
  '..........WrrrrrrrW..XXX......',
  '.........WrrrrrrrrrW.XXX......',
  '........WrrrrrrrrrrrWXXX......',
  '.......WrrrrrrrrrrrrrWXX......',
  '......WrrrrrrrrrrrrrrrW.......',
  '.....WrrrrrrrrrrrrrrrrrW......',
  '....WrrrrrrrrrrrrrrrrrrrW.....',
  '...WrrrrrrrrrrrrrrrrrrrrrW....',
  '..WWWWWWWWWWWWWWWWWWWWWWWWW...',
  '....VVVVVVVVVVVVVVVVVVVVV.....',
  '....VvvvvvVVVVVVVVVvvvvvV.....',
  '....VvYyYvVVvvvvvVVvYyYvV.....',
  '....VvYyYvVVvDDDvVVvYyYvV.....',
  '....VvyyyvVVvDDDvVVvyyyvV.....',
  '....VvYyYvVVvDDDvVVvYyYvV.....',
  '....VvvvvvVVvDDGvVVvvvvvV.....',
  '....VVVVVVVVvDDDvVVVVVVVV.....',
  '....vvvvvvvvvDDDvvvvvvvvv.....',
  '....VVVVVVVVvDDDvVVVVVVVV.....',
  '..WWWWWWWWWWWWWWWWWWWWWWWWW...',
  '.WWWWWWWWWWWWWWWWWWWWWWWWWWW..',
]
const HOUSE_PAL = { V: '#6b3f22', v: '#4a2a14', D: '#3a2010', Y: '#ffd36b', y: '#e09a3a', X: '#7a3324' }

// Choinka z folderu Olka; ubrana dostaje bombki i gwiazdę.
function treeGrid(decorated: boolean, seed: number): string[] {
  if (!decorated) return [...TREE]
  const rows = TREE.map(row => row.split(''))
  const rnd = seeded(seed)
  const inside = (y: number, x: number) => {
    const ch = rows[y]?.[x]
    return ch !== undefined && ch !== '.' && ch !== 'p' && ch !== 'j' && ch !== 'h'
  }
  let placed = 0
  for (let tries = 0; tries < 400 && placed < 16; tries++) {
    const y = 8 + Math.floor(rnd() * 44)
    const x = Math.floor(rnd() * 44)
    if (inside(y, x - 1) && inside(y, x + 2) && inside(y + 1, x) && inside(y + 1, x + 1) && inside(y - 1, x)) {
      const c = ['R', 'G', 'U', 'R', 'G'][placed % 5]
      rows[y][x] = c; rows[y][x + 1] = c; rows[y + 1][x] = c; rows[y + 1][x + 1] = c
      placed++
    }
  }
  const tip = TREE[0].indexOf('i')
  const starRows = ['...G...', '..GGG..', 'GGGGGGG', '.GGGGG.', '..GGG..', '.GG.GG.']
  const pad = ' '.repeat(tip - 3)
  return [...starRows.map(r => pad + r), ...rows.map(r => r.join(''))]
}
const tree = (x: number, y: number, s: number, decorated = false, seed = 1) => sprite(treeGrid(decorated, seed), x, y, s, TREE_PAL)

function presentGrid(w: number, h: number): string[] {
  const mid = Math.floor(w / 2)
  const rows = [' '.repeat(mid - 1) + 'Z.Z']
  for (let y = 0; y < h; y++) {
    let row = ''
    for (let x = 0; x < w; x++) row += x === mid || y === Math.floor(h / 2) ? 'Z' : 'X'
    rows.push(row)
  }
  return rows
}
const present = (x: number, y: number, w: number, h: number, box: string, rib: string) =>
  sprite(presentGrid(w, h), x, y, P, { X: box, Z: rib })

function circleGrid(r: number, ch: string): string[] {
  const rows: string[] = []
  for (let y = -r; y <= r; y++) {
    let row = ''
    for (let x = -r; x <= r; x++) row += x * x + y * y <= r * r + r ? ch : '.'
    rows.push(row)
  }
  return rows
}

function moon(): string {
  const disc = circleGrid(8, 'M').map((row, y) =>
    row.split('').map((c, x) => (c === 'M' && ((x === 6 && y === 5) || (x === 7 && y === 5) || (x === 11 && y === 10) || (x === 5 && y === 11) || (x === 6 && y === 11)) ? 'm' : c)).join(''),
  )
  return (
    `<g opacity="0.08">${sprite(circleGrid(20, 'M'), 1380, 290, 6)}</g>` +
    `<g opacity="0.1">${sprite(circleGrid(14, 'M'), 1380, 254, 6)}</g>` +
    sprite(disc, 1380, 222, 6)
  )
}

// Zaspy ze schodków po 8 jednostek.
function hill(f: (x: number) => number, fill: string, from = 0, to = W): string {
  let d = ''
  for (let x = from; x < to; x += 8) {
    const y = Math.round(f(x) / 8) * 8
    if (y < H) d += `M${x} ${y}h8V${H}h-8z`
  }
  return `<path d="${d}" fill="${fill}"/>`
}
const backHill = (x: number) => 786 + 22 * Math.sin(x / 230 + 1)
const frontHill = (x: number) => 836 + 12 * Math.sin(x / 300)
// Górka do zjeżdżania po prawej, szczyt przy x = 1540.
const mound = (x: number) => (x >= 1540 ? 716 : 716 + (1540 - x) ** 2 * 0.000926)
const ground = (x: number) => snap(frontHill(x)) + 16
const onMound = (x: number) => Math.round(mound(x) / 8) * 8 + 8

// Płatki śniegu z pikseli: mały krzyżyk, średnia i duża gwiazdka.
const FLAKES: Record<string, readonly string[]> = {
  s: ['.W.', 'WWW', '.W.'],
  m: ['W.W.W', '.WWW.', 'WW.WW', '.WWW.', 'W.W.W'],
  l: ['...W...', '.W.W.W.', '..WWW..', 'WWW.WWW', '..WWW..', '.W.W.W.', '...W...'],
}

function flake(shape: readonly string[], x: number, y: number, u: number): string {
  let d = ''
  shape.forEach((row, ry) => {
    let cx = 0
    while (cx < row.length) {
      let len = 1
      while (row[cx + len] === row[cx]) len++
      if (row[cx] === 'W') d += `M${x + cx * u} ${y + ry * u}h${len * u}v${u}h-${len * u}z`
      cx += len
    }
  })
  return d
}

// Warstwa śniegu: wzór na całą wysokość sceny, powtarzany w pionie, przesuwany w dół.
function snowLayer(id: string, cls: string, count: number, shape: string, u: number, seed: number): { def: string; layer: string } {
  const rnd = seeded(seed)
  let d = ''
  for (let i = 0; i < count; i++) d += flake(FLAKES[shape], snap(rnd() * W), snap(rnd() * H), u)
  return {
    def: `<pattern id="${id}" width="${W}" height="${H}" patternUnits="userSpaceOnUse"><path d="${d}" fill="#ffffff"/></pattern>`,
    layer: `<rect class="${cls}" y="-${H}" width="${W}" height="${H * 2}" fill="url(#${id})"/>`,
  }
}
const SNOW = [snowLayer('sn1', 'f1', 80, 's', 2, 7), snowLayer('sn2', 'f2', 44, 'm', 2, 31), snowLayer('sn3', 'f3', 16, 'l', 3, 97)]

function lights(): string {
  const colors = ['#ff5a5a', '#ffd35a', '#6fe39a', '#6fb6ff']
  const sag = (x: number) => 36 + Math.sin(((x % 400) / 400) * Math.PI) * 36
  let wire = ''
  for (let x = 0; x < W; x += 8) wire += `M${x} ${snap(sag(x))}h8v4h-8z`
  let out = `<path d="${wire}" fill="#22352c"/>`
  for (let i = 0; i < 32; i++) {
    const x = 24 + i * 50
    const y = snap(sag(x)) + 4
    out += `<rect class="bulb b${i % 4}" x="${snap(x)}" y="${y}" width="8" height="12" fill="${colors[i % 4]}"/>`
  }
  return out
}

// Spadająca gwiazda leci z lewej w prawo, ogon zostaje z tyłu, po lewej.
function shootingStar(x: number, y: number, cls: string): string {
  let out = ''
  for (let i = 9; i >= 1; i--) {
    out += `<rect x="${x - i * 8}" y="${y - i * 4}" width="4" height="4" fill="#fff6dc" opacity="${(1 - i / 10).toFixed(2)}"/>`
  }
  out += `<rect x="${x - 4}" y="${y - 4}" width="8" height="8" fill="#ffffff"/>`
  return `<g class="shoot ${cls}">${out}</g>`
}

// Zorza: pasy z pikselowych kolumn, każdy odcinek faluje z innym opóźnieniem.
function aurora(): string {
  const bands = [
    { base: 170, amp: 40, phase: 0, colors: ['#3fe0a0', '#41c9c2', '#8a7cff'] },
    { base: 250, amp: 30, phase: 2.2, colors: ['#3fd58a', '#3fb7c9', '#6f6bff'] },
  ]
  let out = ''
  const seg = 16 // kolumn w odcinku
  for (let s = 0; s < W / 8 / seg; s++) {
    let core = ''
    let mid = ''
    let top = ''
    for (const band of bands) {
      for (let c = 0; c < seg; c++) {
        const x = (s * seg + c) * 8
        const y = snap(band.base + band.amp * Math.sin(x / 190 + band.phase))
        core += `M${x} ${y}h8v20h-8z`
        mid += `M${x} ${y - 28}h8v28h-8z`
        top += `M${x} ${y - 60}h8v32h-8z`
      }
    }
    out +=
      `<g class="au" style="animation-delay: -${(s * 0.8).toFixed(1)}s">` +
      `<path d="${core}" fill="${bands[0].colors[0]}" opacity="0.3"/>` +
      `<path d="${mid}" fill="${bands[0].colors[1]}" opacity="0.17"/>` +
      `<path d="${top}" fill="${bands[0].colors[2]}" opacity="0.09"/></g>`
  }
  return `<g class="aurora">${out}</g>`
}

// Domek na zaspie z ciepłym światłem w oknach i dymem z komina.
function house(x: number): string {
  const base = snap(backHill(x)) + 16
  const scale = 4
  const left = snap(x - (30 * scale) / 2)
  const top = snap(base - HOUSE.length * scale)
  let smoke = ''
  for (let i = 0; i < 3; i++) {
    smoke += `<rect class="smoke m${i}" x="${left + 21 * scale + 2}" y="${top - 12}" width="8" height="8" fill="#9aa7b0"/>`
  }
  const glow = (col: number) =>
    `<rect class="lit" x="${left + (col - 2) * scale}" y="${top + 15 * scale}" width="${9 * scale}" height="${9 * scale}" fill="#ffd36b"/>`
  return smoke + glow(5) + glow(19) + sprite(HOUSE, x, base, scale, HOUSE_PAL)
}

// Renifer z saniami pełnymi prezentów, lecą w lewo.
function team(): string {
  const s = 5
  const deerW = 18 * s
  const sleighX = 1050 + deerW / 2 + 40 + (22 * s) / 2
  const rein = `<rect x="${1050 + deerW / 2 - 6}" y="${236 - 6 * s}" width="${sleighX - (22 * s) / 2 - (1050 + deerW / 2) + 12}" height="${s}" fill="#f3c84b"/>`
  return rein + sprite(REINDEER, 1050, 240, s) + sprite(SLEIGH, sleighX, 244, s)
}

// Sanki stoją na szczycie górki, co jakiś czas zjeżdżają w lewo i wracają.
const SLED_FROM = 1470
const SLED_TO = 1260
const SLED_DROP = onMound(SLED_TO) - onMound(SLED_FROM)

// Ubrana choinka stoi przed zaspą, która przykrywa jej pień.
const LEFT_TREE = tree(330, ground(330) + 21, 3, true, 5)

const LEFT =
  present(284, ground(284), 7, 5, '#e53935', '#f3c84b') + present(316, ground(316) + 4, 5, 4, '#1e88e5', '#f5f5f5') +
  present(368, ground(368), 8, 6, '#43a047', '#e53935') + present(400, ground(400) + 4, 5, 4, '#f3c84b', '#d32f2f') +
  sprite(SACK, 462, ground(462)) +
  sprite(SANTA, 510, ground(510)) +
  sprite(ELF, 592, ground(592), P, {}, 'hop') +
  present(600, ground(600) - 32, 6, 5, '#e53935', '#f3c84b')

const MOUND =
  tree(1380, snap(backHill(1380)) + 24, 3.5) +
  tree(1560, onMound(1560) + 20, 2.5, true, 11) +
  hill(mound, '#dde4e9', 1100, W) +
  present(1514, onMound(1514), 6, 5, '#d32f2f', '#f5f5f5') + present(1596, onMound(1596), 6, 4, '#1e88e5', '#f3c84b') +
  sprite(SLED, SLED_FROM, onMound(SLED_FROM) + 4, P, { H: '#d32f2f', J: '#43a047', C: '#f9a825', D: '#8e24aa', Z: '#a0522d', z: '#6d3a1c' }, 'sled')

const RIGHT =
  sprite(ELF, 1008, ground(1008), P, { R: '#c62828', g: '#388e3c' }, 'hop h2') +
  sprite(KID, 1082, ground(1082), P, { C: '#1e88e5', H: '#d32f2f' }) +
  sprite(SNOWMAN, 1160, ground(1160) + 4)

const SCENE = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" shape-rendering="crispEdges">
<defs>${SNOW.map(s => s.def).join('')}</defs>
<style>
.f1 { opacity: 0.4; animation: fall 40s steps(225) infinite; }
.f2 { opacity: 0.65; animation: fall 26s steps(225) infinite; }
.f3 { opacity: 0.9; animation: fall 16s steps(225) infinite; }
@keyframes fall { from { transform: translateY(0px); } to { transform: translateY(${H}px); } }
.bulb { opacity: 0.9; animation: glow 4s steps(2) infinite; }
.b1 { animation-delay: -1s; } .b2 { animation-delay: -2s; } .b3 { animation-delay: -3s; }
@keyframes glow { 0%, 100% { opacity: 0.9; } 50% { opacity: 0.45; } }
.fly { animation: fly 48s linear infinite; }
@keyframes fly { 0% { transform: translate(1000px, 24px); } 50% { transform: translate(-200px, -24px); } 100% { transform: translate(-1500px, 24px); } }
.bob { animation: bob 2s steps(2) infinite; }
@keyframes bob { 0%, 100% { transform: translateY(0px); } 50% { transform: translateY(-8px); } }
.hop { animation: hop 2.4s steps(2) infinite; }
.h2 { animation-delay: -1.2s; }
@keyframes hop { 0%, 100% { transform: translateY(0px); } 50% { transform: translateY(-4px); } }
.shoot { opacity: 0; animation: shoot 14s linear infinite; }
.s2 { animation-delay: -7s; }
@keyframes shoot { 0% { opacity: 0; transform: translate(0px, 0px); } 1% { opacity: 1; } 7% { opacity: 0; transform: translate(560px, 280px); } 100% { opacity: 0; transform: translate(560px, 280px); } }
.au { animation: wave 9s steps(6) infinite; }
@keyframes wave { 0%, 100% { transform: translateY(0px); } 50% { transform: translateY(-24px); } }
.aurora { animation: pulse 20s ease-in-out infinite; }
@keyframes pulse { 0%, 100% { opacity: 0.75; } 50% { opacity: 1; } }
.lit { opacity: 0.16; animation: lamp 6s steps(3) infinite; }
@keyframes lamp { 0%, 100% { opacity: 0.16; } 50% { opacity: 0.24; } }
.smoke { opacity: 0; animation: smoke 6s steps(10) infinite; }
.m1 { animation-delay: -2s; } .m2 { animation-delay: -4s; }
@keyframes smoke { 0% { opacity: 0.6; transform: translate(0px, 0px); } 100% { opacity: 0; transform: translate(16px, -80px); } }
.sled { animation: sled 12s linear infinite; }
@keyframes sled {
  0% { opacity: 1; transform: translate(0px, 0px); }
  55% { opacity: 1; transform: translate(0px, 0px); animation-timing-function: steps(12); }
  75% { opacity: 1; transform: translate(${SLED_TO - SLED_FROM}px, ${SLED_DROP}px); }
  82% { opacity: 0; transform: translate(${SLED_TO - SLED_FROM}px, ${SLED_DROP}px); }
  83% { opacity: 0; transform: translate(0px, 0px); }
  92% { opacity: 0; transform: translate(0px, 0px); }
  100% { opacity: 1; transform: translate(0px, 0px); }
}
</style>
${['#07130e', '#09170f', '#0a1a12', '#0c1d15', '#0d2118', '#0f251b'].map((c, i) => `<rect y="${i * 150}" width="${W}" height="150" fill="${c}"/>`).join('')}
${aurora()}
${moon()}
${SNOW[0].layer}
${shootingStar(220, 110, 's1')}${shootingStar(640, 80, 's2')}
${tree(110, snap(backHill(110)) + 28, 3.5)}${tree(225, snap(backHill(225)) + 24, 3)}
${hill(backHill, '#cfd8df')}
${house(760)}
${MOUND}
${LEFT_TREE}
${hill(frontHill, '#e9eef2')}
${LEFT}${RIGHT}
${SNOW[1].layer}
<g class="fly"><g class="bob">${team()}</g></g>
${SNOW[2].layer}
${lights()}
</svg>`

const LOOK: ThemeSetArgs = {
  colors: theme,
  backdrop: { scene: 'zimowa-noc', glass: { blur: 18, tint: '#0c1a14', opacity: 0.72 } },
  style: {
    UserMessage: USER_MESSAGE,
    AssistantMessage: { backgroundColor: '#11231bee', radius: 14, padding: 12 },
    ToolUse: { backgroundColor: '#11231bee', radius: 8, paddingX: 8 },
  },
  sound: {
    cues: {
      done: { layers: [{ wave: 'bell', notes: ['E5', 'G5', 'C6'], step: 0.12 }], reverb: 0.3 },
    },
  },
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const unpainted = problems.find(line => line.startsWith("Desktop won't paint"))
    if (unpainted !== undefined) {
      $.ui.log(unpainted)
    }
    try {
      await $.theme.set(LOOK)
    } catch (error) {
      $.ui.log(String(error))
      const { style, sound, ...plain } = LOOK
      await $.theme.set(plain)
    }
    return next(e)
  })

  on('ui.render', { component: 'Backdrop' }, ($, e, next) => {
    if (e.surface !== 'desktop' && e.surface !== 'mobile') {
      return next(e)
    }
    const { Svg } = $.ui.resolve(e)
    return <Svg source={SCENE} alt="Pixel art: zimowa noc z zorzą, renifer z saniami, spadające gwiazdy, domek, dzieci na sankach, Mikołaj, elfy, bałwan, choinki i prezenty" />
  })

  // Złota bombka i plakietka „Ho ho ho!” zamiast znacznika 🟢 na początku odpowiedzi; reszta tekstu rysuje się jak zwykle.
  on('ui.render', { component: 'AssistantMessage' }, async ($, e, next) => {
    if (e.surface !== 'desktop') return next(e)
    const rest = withoutMarker(e.props.text)
    if (rest === null) return next(e)
    const { Box, Svg } = $.ui.resolve(e)
    const body = rest.trim() ? await next({ ...e, props: { ...e.props, text: rest } }) : null
    return (
      <Box flexDirection="column" gap={1}>
        <Box flexDirection="row" alignItems="center" gap={1}>
          <Svg source={BAUBLE} alt="Złota bombka" width={20} height={22} />
          <Svg source={HOHOHO} alt="Ho ho ho!" width={76} height={24} />
        </Box>
        {body}
      </Box>
    )
  })
}
