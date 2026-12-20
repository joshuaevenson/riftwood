export const width = 1672
export const height = 941
export const door = { x: 469, y: 450 }
export const reach = 239

export type Point = { x: number; y: number }
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)

// Each pair traces the ground at the feet of the scenery, in background pixels.
const north = [
  [132, 530], [180, 455], [385, 433], [469, 419], [615, 422],
  [694, 388], [715, 293], [960, 282], [1050, 318], [1100, 370],
  [1270, 382], [1400, 419], [1525, 454],
]
const south = [
  [132, 567], [198, 636], [432, 739], [543, 815], [700, 832],
  [962, 832], [1115, 775], [1296, 763], [1456, 633], [1525, 518],
]
function edgeAt(x: number, edge: number[][]) {
  const i = edge.findIndex(([end], index) => index > 0 && x <= end)
  const [x0, y0] = edge[i - 1]
  const [x1, y1] = edge[i]
  return y0 + (y1 - y0) * (x - x0) / (x1 - x0)
}
export function walkable(point: Point): Point {
  const x = Math.max(132, Math.min(1525, point.x))
  return { x, y: Math.max(edgeAt(x, north), Math.min(edgeAt(x, south), point.y)) }
}
export function direction(a: Point, b: Point) {
  const length = distance(a, b) || 1
  return { x: (b.x - a.x) / length, y: (b.y - a.y) / length }
}
export function step(point: Point, dir: Point, amount: number) {
  return walkable({ x: point.x + dir.x * amount, y: point.y + dir.y * amount })
}
