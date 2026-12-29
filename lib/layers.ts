import type { Edge, Node } from '@xyflow/react'
import type { FlowNodeData } from './store'

/** Layers in use, with their number of nodes */
export function layerCounts(nodes: Node<FlowNodeData>[]): Map<string, number> {
  const counts = new Map<string, number>()
  for (const node of nodes) {
    for (const layer of node.data.layers ?? []) counts.set(layer, (counts.get(layer) ?? 0) + 1)
  }
  return counts
}

/**
 * Graph without its hidden layers. A node shows while at least one of its layers does,
 * or when it has none. An edge shows when both its ends do.
 */
export function visibleGraph<E extends Edge>(
  nodes: Node<FlowNodeData>[],
  edges: E[],
  hiddenLayers: string[],
): { nodes: Node<FlowNodeData>[]; edges: E[] } {
  if (hiddenLayers.length === 0) return { nodes, edges }

  const byId = new Map(nodes.map((n) => [n.id, n]))
  const isShown = (node: Node<FlowNodeData>): boolean => {
    const layers = node.data.layers ?? []
    if (layers.length > 0 && layers.every((l) => hiddenLayers.includes(l))) return false
    const parent = node.parentId ? byId.get(node.parentId) : undefined
    return !parent || isShown(parent)
  }

  // A group whose whole content is hidden goes too, rather than leaving an empty box
  const shown = nodes.filter(isShown)
  const groups = new Set(nodes.map((n) => n.parentId))
  const filledGroups = new Set(shown.map((n) => n.parentId))
  const visible = shown.filter((n) => !groups.has(n.id) || filledGroups.has(n.id))

  const ids = new Set(visible.map((n) => n.id))
  return { nodes: visible, edges: edges.filter((e) => ids.has(e.source) && ids.has(e.target)) }
}

/**
 * Graph without this layer. Its nodes stay and always end up visible: other hidden layers
 * that would still hide one of them are shown too.
 */
export function withoutLayer(
  nodes: Node<FlowNodeData>[],
  hiddenLayers: string[],
  layer: string,
): { nodes: Node<FlowNodeData>[]; hiddenLayers: string[] } {
  const members = nodes.filter((n) => n.data.layers?.includes(layer)).map((n) => n.id)
  const kept = nodes.map((n) =>
    members.includes(n.id) ? { ...n, data: { ...n.data, layers: n.data.layers?.filter((l) => l !== layer) } } : n
  )
  const stillHidden = hiddenLayers.filter((l) => l !== layer)

  const byId = new Map(kept.map((n) => [n.id, n]))
  const withParents = (node?: Node<FlowNodeData>): Node<FlowNodeData>[] =>
    node ? [node, ...withParents(byId.get(node.parentId ?? ''))] : []
  const shown = new Set(visibleGraph(kept, [], stillHidden).nodes.map((n) => n.id))
  const stuck = new Set(members.filter((id) => !shown.has(id)))
  // A node can also be hidden through its group, and a group through its content
  const toShow = new Set(
    kept.map(withParents).filter((chain) => chain.some((n) => stuck.has(n.id))).flat().flatMap((n) => n.data.layers ?? [])
  )
  return { nodes: kept, hiddenLayers: stillHidden.filter((l) => !toShow.has(l)) }
}
