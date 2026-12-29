'use client'

import { getBezierPath, Position, useEdges, useNodes, useStoreApi, type InternalNode } from '@xyflow/react'
import { createContext, useContext, useMemo, type ReactNode } from 'react'
import { placeLabels, type EdgeLabel, type Rect } from '@/lib/edgeLabels'
import type { FlowEdgeData } from '@/lib/store'

const LabelPositionsContext = createContext<Map<string, number>>(new Map())

/** Automatic label position of an edge, as a fraction of its path */
export function useAutoLabelPosition(edgeId: string): number {
  return useContext(LabelPositionsContext).get(edgeId) ?? 0.5
}

function handlePoint(node: InternalNode | undefined, type: 'source' | 'target', handleId?: string | null) {
  const handles = node?.internals.handleBounds?.[type]
  const handle = handleId ? handles?.find((h) => h.id === handleId) : handles?.[0]
  if (!node || !handle) return null
  const { position, width, height } = handle
  const x = node.internals.positionAbsolute.x + handle.x
  const y = node.internals.positionAbsolute.y + handle.y
  switch (position) {
    case Position.Top: return { x: x + width / 2, y, position }
    case Position.Bottom: return { x: x + width / 2, y: y + height, position }
    case Position.Left: return { x, y: y + height / 2, position }
    case Position.Right: return { x: x + width, y: y + height / 2, position }
  }
}

export function EdgeLabelPositions({ children }: { children: ReactNode }) {
  const nodes = useNodes()
  const edges = useEdges()
  const store = useStoreApi()

  const positions = useMemo(() => {
    const { nodeLookup } = store.getState()

    const labels: EdgeLabel[] = []
    for (const edge of edges) {
      if (typeof edge.label !== 'string' || !edge.label) continue
      const source = handlePoint(nodeLookup.get(edge.source), 'source', edge.sourceHandle)
      const target = handlePoint(nodeLookup.get(edge.target), 'target', edge.targetHandle)
      if (!source || !target) continue
      const [path] = getBezierPath({
        sourceX: source.x, sourceY: source.y, sourcePosition: source.position,
        targetX: target.x, targetY: target.y, targetPosition: target.position,
      })
      labels.push({ id: edge.id, path, text: edge.label, position: (edge.data as FlowEdgeData | undefined)?.labelPosition })
    }

    const obstacles: Rect[] = nodes
      .filter((n) => !n.data.isSubgraph)
      .map((n) => ({
        ...(nodeLookup.get(n.id)?.internals.positionAbsolute ?? n.position),
        width: n.measured?.width ?? 0,
        height: n.measured?.height ?? 0,
      }))

    return placeLabels(labels, obstacles)
  }, [nodes, edges, store])

  return <LabelPositionsContext value={positions}>{children}</LabelPositionsContext>
}
