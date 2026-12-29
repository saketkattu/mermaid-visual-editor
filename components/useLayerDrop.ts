import { useRef, type MouseEvent } from 'react'
import { useReactFlow, type Node, type Viewport } from '@xyflow/react'
import { useFlowStore, type FlowNodeData } from '@/lib/store'

type FlowNode = Node<FlowNodeData>

// React Flow also calls the drag handlers with touch events
function pointerOf(event: MouseEvent) {
  const { clientX: x, clientY: y } = 'changedTouches' in event ? (event as unknown as TouchEvent).changedTouches[0] : event
  return { x, y }
}

/** Drag nodes from the canvas onto a layer of the inspector; the diagram stays as it was before the drag. */
export function useLayerDrop() {
  const { getViewport, setViewport } = useReactFlow()
  const origin = useRef<{ viewport: Viewport; nodes: FlowNode[] } | null>(null)

  const onNodeDragStart = (_event: MouseEvent, _node: FlowNode, nodes: FlowNode[]) => {
    origin.current = { viewport: getViewport(), nodes }
  }

  const onNodeDrag = (event: MouseEvent, _node: FlowNode, nodes: FlowNode[]) => {
    const { x, y } = pointerOf(event)
    const target = document.elementFromPoint(x, y)
    if (!origin.current || !target?.closest('[data-inspector]')) {
      if (useFlowStore.getState().layerDrag) useFlowStore.setState({ layerDrag: null })
      return
    }
    // Over the inspector: put the view and the nodes back where the drag started
    setViewport(origin.current.viewport)
    useFlowStore.getState().onNodesChange(
      origin.current.nodes.map((n) => ({ id: n.id, type: 'position', position: n.position, dragging: false }))
    )
    const layer = target.closest<HTMLElement>('[data-layer]')?.dataset.layer ?? null
    const label = nodes.length === 1 ? nodes[0].data.label : `${nodes.length} nodes`
    useFlowStore.setState({ layerDrag: { x, y, label, layer } })
  }

  /** Ends the drag; returns true when the nodes were released over the inspector. */
  const dropOnLayer = (event: MouseEvent, node: FlowNode, nodes: FlowNode[]) => {
    onNodeDrag(event, node, nodes)
    origin.current = null
    const { layerDrag, setNodesLayer, nodes: all } = useFlowStore.getState()
    if (!layerDrag) return false
    useFlowStore.setState({ layerDrag: null })
    const { layer } = layerDrag
    if (layer !== null) {
      const dragged = new Set(nodes.map((n) => n.id))
      const added = all.filter((n) => dragged.has(n.id) && !n.data.layers?.includes(layer)).map((n) => n.id)
      if (added.length > 0) setNodesLayer(added, layer, true)
    }
    return true
  }

  return { onNodeDragStart, onNodeDrag, dropOnLayer }
}
