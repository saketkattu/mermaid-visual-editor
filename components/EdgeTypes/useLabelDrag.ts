import { useReactFlow } from '@xyflow/react'
import { useRef, useState, type PointerEvent } from 'react'
import { nearestT, type Point } from '@/lib/edgeLabels'
import { useFlowStore } from '@/lib/store'

/** Slide an edge label along its path; the position is saved on release, as one undo step */
export function useLabelDrag(edgeId: string, path: string) {
  const { screenToFlowPosition } = useReactFlow()
  const updateEdgeType = useFlowStore((s) => s.updateEdgeType)
  const start = useRef<Point | null>(null)
  const [t, setT] = useState<number | null>(null)

  const end = () => {
    start.current = null
    setT(null)
  }

  const handlers = {
    onPointerDown: (e: PointerEvent) => {
      if (e.button !== 0 || e.target instanceof HTMLInputElement) return
      start.current = { x: e.clientX, y: e.clientY }
      e.currentTarget.setPointerCapture(e.pointerId)
    },
    onPointerMove: (e: PointerEvent) => {
      if (!start.current) return
      // Small moves are clicks, so double-click to edit keeps working
      if (t === null && Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y) < 4) return
      setT(nearestT(path, screenToFlowPosition({ x: e.clientX, y: e.clientY })))
    },
    onPointerUp: () => {
      if (t !== null) updateEdgeType(edgeId, { labelPosition: t })
      end()
    },
    onPointerCancel: end,
  }

  return { t, handlers }
}
