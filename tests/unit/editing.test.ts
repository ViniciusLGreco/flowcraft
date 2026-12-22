import { describe, expect, it } from 'vitest'
import { createAppointmentExample } from '../../src/examples/appointment'
import { LIMITS, NODE_TYPES } from '../../src/journey/document'
import type { JourneyNode } from '../../src/journey/document'
import { applyEdit } from '../../src/journey/editing'

const newNode: JourneyNode = { id: 'new-node', type: 'step', title: 'Nova etapa', position: { x: 0, y: 0 } }

describe('journey editing', () => {
  it.each(NODE_TYPES)('adds the %s node to the document v1', (type) => {
    const initial = createAppointmentExample()
    const result = applyEdit(initial, { type: 'add-node', node: { ...newNode, type } })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.document.format).toBe('flowcraft.journey')
    expect(result.document.schemaVersion).toBe(1)
    expect(result.document.nodes.at(-1)).toEqual({ ...newNode, type })
    expect(initial.nodes).toHaveLength(8)
  })

  it('edits text and positions without mutating the previous document', () => {
    const initial = createAppointmentExample()
    const edited = applyEdit(initial, { type: 'edit-node', id: 'start', title: 'Solicitar remarcação', description: 'Contexto' })
    if (!edited.ok) throw new Error(edited.code)
    const moved = applyEdit(edited.document, { type: 'move-node', id: 'start', position: { x: -24, y: 40 } })
    if (!moved.ok) throw new Error(moved.code)
    expect(moved.document.nodes[0]).toMatchObject({ title: 'Solicitar remarcação', position: { x: -24, y: 40 } })
    expect(initial.nodes[0]).toMatchObject({ title: 'Pedir remarcação', position: { x: 32, y: 75 } })
    expect(moved.document.edges).toBe(initial.edges)
  })

  it('deletes incident connections in the same document edit', () => {
    const initial = createAppointmentExample()
    const result = applyEdit(initial, { type: 'delete-node', id: 'availability' })
    if (!result.ok) throw new Error(result.code)
    expect(result.document.nodes.some((node) => node.id === 'availability')).toBe(false)
    expect(result.document.edges.map((edge) => edge.id)).toEqual(['enter', 'finish', 'keep', 'return'])
    expect(initial.edges).toHaveLength(7)
  })

  it('allows incomplete decisions, return loops, and parallel outcomes in a draft', () => {
    const initial = createAppointmentExample()
    const self = applyEdit(initial, { type: 'add-edge', edge: { id: 'again', source: 'retry', target: 'retry' } })
    if (!self.ok) throw new Error(self.code)
    const parallel = applyEdit(self.document, {
      type: 'add-edge', edge: { id: 'yes-alt', source: 'availability', target: 'choose', label: 'Confirmar' },
    })
    if (!parallel.ok) throw new Error(parallel.code)
    expect(parallel.document.edges.map((edge) => edge.id)).toContain('again')
    const rename = applyEdit(parallel.document, { type: 'edit-edge', id: 'yes-alt', label: 'Prosseguir' })
    if (!rename.ok) throw new Error(rename.code)
    expect(rename.document.edges.at(-1)?.label).toBe('Prosseguir')
    const deleted = applyEdit(rename.document, { type: 'delete-edge', id: 'yes-alt' })
    if (!deleted.ok) throw new Error(deleted.code)
    expect(deleted.document.edges.some((edge) => edge.id === 'yes')).toBe(true)
    expect(deleted.document.edges.some((edge) => edge.id === 'yes-alt')).toBe(false)
  })

  it('rejects missing endpoints and duplicate node or edge IDs', () => {
    const initial = createAppointmentExample()
    expect(applyEdit(initial, { type: 'add-node', node: { ...newNode, id: 'start' } })).toEqual({ ok: false, code: 'invalidId' })
    expect(applyEdit(initial, { type: 'add-edge', edge: { id: 'enter', source: 'start', target: 'consult' } })).toEqual({ ok: false, code: 'invalidId' })
    expect(applyEdit(initial, { type: 'add-edge', edge: { id: 'invalid', source: 'start', target: 'missing' } })).toEqual({ ok: false, code: 'missingEndpoints' })
    expect(applyEdit(initial, { type: 'delete-node', id: 'missing' })).toEqual({ ok: false, code: 'missingNode' })
  })

  it('enforces bounds for coordinates and counts characters as Unicode code points', () => {
    const initial = createAppointmentExample()
    for (const x of [NaN, Infinity, -LIMITS.position - 1, LIMITS.position + 1]) {
      expect(applyEdit(initial, { type: 'move-node', id: 'start', position: { x, y: 0 } })).toEqual({ ok: false, code: 'invalidPosition' })
    }
    expect(applyEdit(initial, { type: 'move-node', id: 'start', position: { x: LIMITS.position, y: -LIMITS.position } }).ok).toBe(true)
    expect(applyEdit(initial, { type: 'add-node', node: { ...newNode, title: '🧭'.repeat(LIMITS.title) } }).ok).toBe(true)
    expect(applyEdit(initial, { type: 'add-node', node: { ...newNode, title: '🧭'.repeat(LIMITS.title + 1) } })).toEqual({ ok: false, code: 'invalidTitle' })
    expect(applyEdit(initial, { type: 'edit-node', id: 'start', title: ' ' })).toEqual({ ok: false, code: 'invalidTitle' })
    expect(applyEdit(initial, { type: 'edit-edge', id: 'yes', label: 'A'.repeat(LIMITS.label + 1) })).toEqual({ ok: false, code: 'invalidLabel' })
  })

  it('enforces the document limits on the next operation after the exact maximum', () => {
    const initial = createAppointmentExample()
    const almostFull = {
      ...initial,
      nodes: Array.from({ length: LIMITS.nodes - 1 }, (_, index) => ({ ...newNode, id: 'node-' + index })),
      edges: Array.from({ length: LIMITS.edges - 1 }, (_, index) => ({ source: 'node-0', target: 'node-1', id: 'edge-' + index })),
    }
    const fullNodes = applyEdit(almostFull, { type: 'add-node', node: newNode })
    if (!fullNodes.ok) throw new Error(fullNodes.code)
    expect(fullNodes.document.nodes).toHaveLength(LIMITS.nodes)
    expect(applyEdit(fullNodes.document, { type: 'add-node', node: { ...newNode, id: 'extra' } })).toEqual({ ok: false, code: 'nodesLimit' })
    const fullEdges = applyEdit(almostFull, { type: 'add-edge', edge: { id: 'final', source: 'node-0', target: 'node-1' } })
    if (!fullEdges.ok) throw new Error(fullEdges.code)
    expect(fullEdges.document.edges).toHaveLength(LIMITS.edges)
    expect(applyEdit(fullEdges.document, { type: 'add-edge', edge: { id: 'extra', source: 'node-0', target: 'node-1' } })).toEqual({ ok: false, code: 'edgesLimit' })
  })
})
