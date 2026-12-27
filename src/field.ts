export const width = 1672
export const height = 941
export const door = { x: 469, y: 450 }
export const counter = { x: 463, y: 562 }
export const rift = { x: 1309, y: 395 }
export const reach = 239

export type Area = 'glade' | 'fork' | 'home'
export type Point = { x: number; y: number }
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)

// Each pair traces the ground at the feet of the scenery, in background pixels.
const gladeNorth = [
  [132, 530], [180, 455], [385, 433], [469, 419], [615, 422],
  [694, 388], [715, 293], [960, 282], [1050, 318], [1100, 370],
  [1270, 382], [1400, 419], [1525, 454],
]
const gladeSouth = [
  [132, 567], [198, 636], [432, 739], [543, 815], [700, 832],
  [962, 832], [1115, 775], [1296, 763], [1456, 633], [1525, 518],
]
const forkNorth = [
  [80, 462], [210, 306], [526, 260], [690, 218], [736, 160],
  [936, 160], [990, 218], [1180, 234], [1460, 316], [1592, 462],
]
const forkSouth = [
  [80, 563], [245, 700], [511, 796], [915, 805], [1370, 747], [1592, 564],
]
export const exits = {
  glade: { x: 836, y: 832, to: 'fork' },
  home: { x: 836, y: 832, to: 'glade' },
  fork: { x: 836, y: 160, to: 'glade' },
} as const

export function atExit(area: Area, point: Point) {
  const exit = exits[area]
  return Math.abs(point.x - exit.x) <= 100 && Math.abs(point.y - exit.y) < 4
}

function edgeAt(x: number, edge: number[][]) {
  const i = edge.findIndex(([end], index) => index > 0 && x <= end)
  const [x0, y0] = edge[i - 1]
  const [x1, y1] = edge[i]
  return y0 + (y1 - y0) * (x - x0) / (x1 - x0)
}
export function walkable(area: Area, point: Point): Point {
  if (area === 'home') {
    const x = Math.max(206, Math.min(1460, point.x))
    const bottom = Math.abs(x - exits.home.x) < 100 ? exits.home.y : 779
    return { x, y: Math.max(504, Math.min(bottom, point.y)) }
  }
  const north = area === 'glade' ? gladeNorth : forkNorth
  const south = area === 'glade' ? gladeSouth : forkSouth
  const x = Math.max(north[0][0], Math.min(north[north.length - 1][0], point.x))
  return { x, y: Math.max(edgeAt(x, north), Math.min(edgeAt(x, south), point.y)) }
}
export function direction(a: Point, b: Point) {
  const length = distance(a, b) || 1
  return { x: (b.x - a.x) / length, y: (b.y - a.y) / length }
}
export function step(area: Area, point: Point, dir: Point, amount: number) {
  return walkable(area, { x: point.x + dir.x * amount, y: point.y + dir.y * amount })
}
