import assert from 'node:assert'
import test from 'node:test'
import { labelRect, nearestT, overlapArea, placeLabels, pointAt } from './edgeLabels.ts'

const path = 'M0,0 C0,100 200,100 200,200'

test('pointAt follows the curve', () => {
  assert.deepStrictEqual(pointAt(path, 0), { x: 0, y: 0 })
  assert.deepStrictEqual(pointAt(path, 0.5), { x: 100, y: 100 })
  assert.deepStrictEqual(pointAt(path, 1), { x: 200, y: 200 })
})

test('nearestT finds the closest point and stays off the ends', () => {
  assert.strictEqual(nearestT(path, pointAt(path, 0.3)), 0.3)
  assert.strictEqual(nearestT(path, { x: -500, y: -500 }), 0.05)
  assert.strictEqual(nearestT(path, { x: 900, y: 900 }), 0.95)
})

test('placeLabels keeps a lone label in the middle', () => {
  assert.strictEqual(placeLabels([{ id: 'a', path, text: 'Yes' }], []).get('a'), 0.5)
})

test('placeLabels separates labels sharing the same line', () => {
  const labels = ['a', 'b', 'c'].map((id) => ({ id, path, text: 'Yes' }))
  const placed = placeLabels(labels, [])
  const rects = labels.map((l) => labelRect(l.path, placed.get(l.id)!, l.text))
  assert.strictEqual(overlapArea(rects[0], rects[1]), 0)
  assert.strictEqual(overlapArea(rects[0], rects[2]), 0)
  assert.strictEqual(overlapArea(rects[1], rects[2]), 0)
})

test('placeLabels avoids nodes', () => {
  const node = { x: 60, y: 80, width: 80, height: 40 }
  const t = placeLabels([{ id: 'a', path, text: 'Yes' }], [node]).get('a')!
  assert.strictEqual(overlapArea(labelRect(path, t, 'Yes'), node), 0)
})

test('placeLabels never moves a label placed by hand', () => {
  const placed = placeLabels(
    [{ id: 'auto', path, text: 'Yes' }, { id: 'manual', path, text: 'No', position: 0.5 }],
    [{ x: 60, y: 80, width: 80, height: 40 }],
  )
  assert.strictEqual(placed.get('manual'), 0.5)
  assert.notStrictEqual(placed.get('auto'), 0.5)
})

test('placeLabels revisits earlier labels once later ones are placed', () => {
  // "long" can sit anywhere on its line, "short" only fits near the middle of its own
  const long = { id: 'long', path: 'M0,0 C0,100 0,200 0,300', text: 'Yes' }
  const short = { id: 'short', path: 'M0,150 C0,150 0,150 0,150', text: 'No' }
  const placed = placeLabels([long, short], [])
  assert.strictEqual(
    overlapArea(labelRect(long.path, placed.get('long')!, long.text), labelRect(short.path, placed.get('short')!, short.text)),
    0,
  )
})
