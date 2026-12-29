export interface Point { x: number; y: number }
export interface Rect extends Point { width: number; height: number }

export interface EdgeLabel {
  id: string
  path: string
  text: string
  /** Position set by hand, as a fraction of the edge */
  position?: number
}

/** Point at fraction t of a cubic bezier SVG path ("Mx,y Cx,y x,y x,y") */
export function pointAt(path: string, t: number): Point {
  const [x0, y0, x1, y1, x2, y2, x3, y3] = path.match(/-?\d*\.?\d+(?:e[-+]?\d+)?/gi)!.map(Number)
  const u = 1 - t
  const at = (a: number, b: number, c: number, d: number) =>
    u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d
  return { x: at(x0, x1, x2, x3), y: at(y0, y1, y2, y3) }
}

/** Fraction of the path closest to a point, kept off the node handles */
export function nearestT(path: string, point: Point): number {
  let best = 0.5
  let bestDistance = Infinity
  for (let i = 5; i <= 95; i++) {
    const p = pointAt(path, i / 100)
    const distance = Math.hypot(p.x - point.x, p.y - point.y)
    if (distance < bestDistance) {
      best = i / 100
      bestDistance = distance
    }
  }
  return best
}

// ponytail: size estimated from the text (12px font), measure the DOM if labels get richer
export function labelRect(path: string, t: number, text: string): Rect {
  const { x, y } = pointAt(path, t)
  const width = text.length * 6.4 + 18
  const height = 24
  return { x: x - width / 2, y: y - height / 2, width, height }
}

export function overlapArea(a: Rect, b: Rect): number {
  const w = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)
  const h = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y)
  return w > 0 && h > 0 ? w * h : 0
}

// Middle first, then further and further towards each end
const CANDIDATES = [0.5, ...[0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.35, 0.4].flatMap((d) => [0.5 - d, 0.5 + d])]

/**
 * Slide labels along their edge so they cover neither each other nor a node.
 * Labels placed by hand stay put and the others avoid them.
 */
// ponytail: local search, a dense graph may keep some overlap; reserve room in the layout if it matters
export function placeLabels(labels: EdgeLabel[], nodes: Rect[]): Map<string, number> {
  const placed = new Map<string, number>()
  const rects = new Map<string, Rect>()
  const place = ({ id, path, text }: EdgeLabel, t: number) => {
    placed.set(id, t)
    rects.set(id, labelRect(path, t, text))
  }

  for (const label of labels) {
    if (label.position !== undefined) place(label, label.position)
  }

  // Later passes let the first labels make room for the last ones
  for (let pass = 0; pass < 4; pass++) {
    let moved = false
    for (const label of labels) {
      if (label.position !== undefined) continue
      rects.delete(label.id)
      const obstacles = [...nodes, ...rects.values()]
      let best = 0.5
      let bestOverlap = Infinity
      for (const t of CANDIDATES) {
        const rect = labelRect(label.path, t, label.text)
        const overlap = obstacles.reduce((sum, o) => sum + overlapArea(rect, o), 0)
        if (overlap < bestOverlap) {
          best = t
          bestOverlap = overlap
        }
        if (overlap === 0) break
      }
      moved ||= placed.get(label.id) !== best
      place(label, best)
    }
    if (!moved) break
  }

  return placed
}
