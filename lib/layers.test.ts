import assert from 'node:assert'
import test, { beforeEach } from 'node:test'
import type { Edge, Node } from '@xyflow/react'
import { layerCounts, visibleGraph, withoutLayer } from './layers.ts'
import { serialize } from './serializer.ts'
import { useFlowStore, type FlowNodeData } from './store.ts'

const node = (id: string, layers?: string[], extra: Partial<Node<FlowNodeData>> = {}): Node<FlowNodeData> => ({
  id, position: { x: 0, y: 0 }, ...extra, data: { label: id, shape: 'rectangle', layers, ...extra.data },
})
const edge = (source: string, target: string): Edge => ({ id: `${source}-${target}`, source, target })
const group = (id: string, layers?: string[]) =>
  node(id, layers, { data: { label: id, shape: 'rectangle', layers, isSubgraph: true } })
const ids = (items: { id: string }[]) => items.map((i) => i.id)

const nodes = [node('free'), node('net', ['network']), node('both', ['network', 'backup']), node('bak', ['backup'])]
const edges = [edge('free', 'net'), edge('free', 'both'), edge('both', 'bak')]

test('visibleGraph returns the graph untouched when nothing is hidden', () => {
  const visible = visibleGraph(nodes, edges, [])
  assert.strictEqual(visible.nodes, nodes)
  assert.strictEqual(visible.edges, edges)
})

test('visibleGraph hides a node once all its layers are hidden, with its edges', () => {
  const one = visibleGraph(nodes, edges, ['network'])
  assert.deepStrictEqual(ids(one.nodes), ['free', 'both', 'bak'])
  assert.deepStrictEqual(ids(one.edges), ['free-both', 'both-bak'])

  const two = visibleGraph(nodes, edges, ['network', 'backup'])
  assert.deepStrictEqual(ids(two.nodes), ['free'])
  assert.deepStrictEqual(two.edges, [])
})

test('visibleGraph hides the content of a hidden group, and a group left empty', () => {
  const inGroup = [group('g', ['network']), node('child', undefined, { parentId: 'g' })]
  assert.deepStrictEqual(visibleGraph(inGroup, [], ['network']).nodes, [])

  const emptied = [group('g'), node('child', ['network'], { parentId: 'g' }), group('new')]
  assert.deepStrictEqual(ids(visibleGraph(emptied, [], ['network']).nodes), ['new'])
})

test('layerCounts lists each layer with its number of nodes', () => {
  assert.deepStrictEqual([...layerCounts(nodes)], [['network', 2], ['backup', 2]])
})

test('serialize leaves hidden layers out', () => {
  assert.strictEqual(
    serialize(nodes, edges, { hiddenLayers: ['network'] }),
    'flowchart TD\n  free["free"]\n  both["both"]\n  bak["bak"]\n  free --> both\n  both --> bak',
  )
})

beforeEach(() => useFlowStore.setState({ nodes, edges, hiddenLayers: [], past: [], future: [] }))
const state = () => useFlowStore.getState()
const layersOf = (id: string) => state().nodes.find((n) => n.id === id)!.data.layers

test('setNodesLayer adds and removes a layer on several nodes in one undo step', () => {
  state().setNodesLayer(['free', 'net'], 'network', true)
  assert.deepStrictEqual([layersOf('free'), layersOf('net')], [['network'], ['network']])
  assert.strictEqual(state().past.length, 1)
  state().setNodesLayer(['free', 'net'], 'network', false)
  assert.deepStrictEqual([layersOf('free'), layersOf('net')], [[], []])
  state().undo()
  assert.deepStrictEqual(layersOf('free'), ['network'])
})

test('adding nodes to a hidden layer shows it, so they do not vanish', () => {
  state().toggleLayerVisibility('network')
  state().setNodesLayer(['free'], 'network', true)
  assert.deepStrictEqual(state().hiddenLayers, [])
})

test('hiding a layer deselects what it hides', () => {
  useFlowStore.setState({
    nodes: nodes.map((n) => ({ ...n, selected: true })), edges: edges.map((e) => ({ ...e, selected: true })),
  })
  state().toggleLayerVisibility('network')
  assert.deepStrictEqual(ids(state().nodes.filter((n) => n.selected)), ['free', 'both', 'bak'])
  assert.deepStrictEqual(ids(state().edges.filter((e) => e.selected)), ['free-both', 'both-bak'])
})

test('deleting a node also removes what hidden layers attached to it', () => {
  useFlowStore.setState({
    nodes: [group('g'), node('shown', undefined, { parentId: 'g' }), node('hid', ['network'], { parentId: 'g' }), ...nodes],
    edges: [...edges, edge('hid', 'free')], hiddenLayers: ['network'],
  })
  state().onNodesChange([{ type: 'remove', id: 'g' }, { type: 'remove', id: 'shown' }, { type: 'remove', id: 'both' }])
  assert.deepStrictEqual(ids(state().nodes), ['free', 'net', 'bak'])
  assert.deepStrictEqual(ids(state().edges), ['free-net'])
})

test('loading restores hidden layers and importing clears them', () => {
  state().loadDiagram(nodes, edges as never, ['backup'])
  assert.deepStrictEqual(state().hiddenLayers, ['backup'])
  state().importDiagram(nodes, edges as never, { direction: 'TD', theme: 'default', look: 'classic', curveStyle: 'basis' })
  assert.deepStrictEqual(state().hiddenLayers, [])
})

test('deleting a layer keeps its nodes and shows them', () => {
  useFlowStore.setState({ nodes, edges: edges as never, hiddenLayers: ['network'], past: [] })
  state().deleteLayer('network')
  assert.deepStrictEqual(ids(state().nodes), ids(nodes))
  assert.deepStrictEqual([...layerCounts(state().nodes)], [['backup', 2]])
  assert.deepStrictEqual(state().hiddenLayers, [])
  state().undo()
  assert.strictEqual(layerCounts(state().nodes).get('network'), 2)
})

test('deleting a layer shows its nodes even when another layer would hide them', () => {
  const shownAfter = (graph: Node<FlowNodeData>[], hidden: string[]) => {
    const after = withoutLayer(graph, hidden, 'gone')
    return [ids(visibleGraph(after.nodes, [], after.hiddenLayers).nodes), after.hiddenLayers]
  }
  // In another hidden layer; layers that hide none of its nodes stay hidden
  assert.deepStrictEqual(shownAfter([node('a', ['gone', 'x']), node('b', ['y'])], ['gone', 'x', 'y']), [['a'], ['y']])
  assert.deepStrictEqual(shownAfter([node('a', ['gone', 'x'])], ['x']), [['a'], []])
  // Hidden through its group, or a group through its content
  assert.deepStrictEqual(shownAfter([group('g', ['x']), node('a', ['gone'], { parentId: 'g' })], ['x']), [['g', 'a'], []])
  assert.deepStrictEqual(shownAfter([group('g', ['gone']), node('a', ['x'], { parentId: 'g' })], ['x']), [['g', 'a'], []])
})
