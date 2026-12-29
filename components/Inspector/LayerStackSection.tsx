'use client'

import { useState, type FormEvent } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { layerCounts } from '@/lib/layers'
import { useFlowStore } from '@/lib/store'

const NEU_BG = 'var(--neu-bg)'

function IconEye({ off }: { off: boolean }) {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z" />
      <circle cx="12" cy="12" r="3" />
      {off && <line x1="3" y1="3" x2="21" y2="21" />}
    </svg>
  )
}

export function LayerStackSection() {
  const nodes = useFlowStore((s) => s.nodes)
  const { hiddenLayers, toggleLayerVisibility, setNodesLayer, deleteLayer } = useFlowStore(
    useShallow((s) => ({
      hiddenLayers: s.hiddenLayers,
      toggleLayerVisibility: s.toggleLayerVisibility,
      setNodesLayer: s.setNodesLayer,
      deleteLayer: s.deleteLayer,
    }))
  )
  const layerDrag = useFlowStore((s) => s.layerDrag)
  const [name, setName] = useState('')

  const layers = [...layerCounts(nodes)]
  const selected = nodes.filter((n) => n.selected)
  const selectedIds = selected.map((n) => n.id)

  const handleAdd = (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim() || selected.length === 0) return
    setNodesLayer(selectedIds, name.trim(), true)
    setName('')
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12, color: '#374151' }}>
      {layers.map(([layer, count]) => {
        const hidden = hiddenLayers.includes(layer)
        const members = selected.filter((n) => n.data.layers?.includes(layer)).length
        const all = selected.length > 0 && members === selected.length
        return (
          <div
            key={layer}
            data-layer={layer}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              // Fill the gap between rows, so that a drop cannot fall between two layers
              padding: '3px 4px',
              margin: '-3px -4px',
              borderRadius: 10,
              boxShadow: layerDrag?.layer === layer ? '0 0 0 2px #4F46E5' : undefined,
            }}
          >
            <button
              onClick={() => toggleLayerVisibility(layer)}
              title={hidden ? 'Show view' : 'Hide view'}
              aria-label={`${hidden ? 'Show' : 'Hide'} view ${layer}`}
              style={{
                background: NEU_BG,
                border: 'none',
                borderRadius: 8,
                boxShadow: hidden ? 'var(--neu-shadow-inset)' : 'var(--neu-shadow-raised)',
                padding: '5px 7px',
                display: 'flex',
                color: hidden ? '#9ca3af' : '#4F46E5',
                cursor: 'pointer',
              }}
            >
              <IconEye off={hidden} />
            </button>
            <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', opacity: hidden ? 0.5 : 1 }} title={layer}>
              {layer} <span style={{ color: '#9ca3af' }}>({count})</span>
            </span>
            {selected.length > 0 && (
              <input
                type="checkbox"
                checked={all}
                ref={(el) => { if (el) el.indeterminate = members > 0 && !all }}
                onChange={() => setNodesLayer(selectedIds, layer, !all)}
                aria-label={`Selection in view ${layer}`}
                title="Put the selected nodes in this view"
              />
            )}
            <button
              onClick={() => deleteLayer(layer)}
              title="Delete view (its nodes stay in the diagram)"
              aria-label={`Delete view ${layer}`}
              style={{ background: 'none', border: 'none', padding: '2px 6px', fontSize: 14, lineHeight: 1, color: '#9ca3af', cursor: 'pointer' }}
            >
              ×
            </button>
          </div>
        )
      })}

      {selected.length > 0 ? (
        <form onSubmit={handleAdd} style={{ display: 'flex', gap: 6 }}>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="New view for the selection…"
            aria-label="New view name"
            style={{ flex: 1, minWidth: 0, background: NEU_BG, border: 'none', borderRadius: 8, boxShadow: 'var(--neu-shadow-inset)', padding: '6px 10px', fontSize: 11 }}
          />
          <button
            type="submit"
            disabled={!name.trim()}
            style={{ background: NEU_BG, border: 'none', borderRadius: 8, boxShadow: 'var(--neu-shadow-raised)', padding: '5px 10px', fontSize: 11, fontWeight: 500, color: '#6B7280', cursor: name.trim() ? 'pointer' : 'not-allowed', opacity: name.trim() ? 1 : 0.4 }}
          >
            Add
          </button>
        </form>
      ) : (
        <div style={{ fontSize: 11, color: '#9ca3af' }}>Select nodes to put them in a view, or drag them onto one</div>
      )}

      {hiddenLayers.length > 0 && (
        <div style={{ fontSize: 11, color: '#9ca3af' }}>Hidden views are left out of Mermaid and SVG exports</div>
      )}

      {layerDrag && (
        <div
          style={{
            position: 'fixed',
            left: layerDrag.x + 12,
            top: layerDrag.y + 12,
            zIndex: 50,
            pointerEvents: 'none',
            maxWidth: 160,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
            background: '#4F46E5',
            color: '#fff',
            borderRadius: 8,
            padding: '4px 8px',
            fontSize: 11,
          }}
        >
          {layerDrag.label}
        </div>
      )}
    </div>
  )
}
