import { LIMITS, NODE_TYPES } from './document'
import type { JourneyDocument, JourneyEdge, JourneyNode, Point } from './document'

export type Edit =
  | { type: 'add-node'; node: JourneyNode }
  | { type: 'move-node'; id: string; position: Point }
  | { type: 'edit-node'; id: string; title: string; description?: string }
  | { type: 'delete-node'; id: string }
  | { type: 'add-edge'; edge: JourneyEdge }
  | { type: 'edit-edge'; id: string; label: string }
  | { type: 'delete-edge'; id: string }

export type EditError = 'invalidId' | 'nodesLimit' | 'edgesLimit' | 'missingNode' |
  'missingEdge' | 'invalidType' | 'invalidTitle' | 'invalidDescription' |
  'invalidPosition' | 'invalidLabel' | 'missingEndpoints'

export type EditResult = { ok: true; document: JourneyDocument } | { ok: false; code: EditError }

const validId = (id: string) => /^[a-zA-Z0-9_-]{1,64}$/.test(id)
const within = (text: string | undefined, limit: number) =>
  text === undefined || Array.from(text).length <= limit

function validPosition({ x, y }: Point) {
  return [x, y].every((value) => Number.isFinite(value) && Math.abs(value) <= LIMITS.position)
}

function validTitle(title: string) {
  return title.trim().length > 0 && within(title, LIMITS.title)
}

export function applyEdit(document: JourneyDocument, edit: Edit): EditResult {
  const success = (change: Partial<JourneyDocument>): EditResult => ({
    ok: true,
    document: { ...document, ...change },
  })
  const failure = (code: EditError): EditResult => ({ ok: false, code })
  const findNode = (id: string) => document.nodes.some((node) => node.id === id)
  const findEdge = (id: string) => document.edges.some((edge) => edge.id === id)
  const replaceNode = (id: string, update: Partial<JourneyNode>) =>
    success({ nodes: document.nodes.map((node) => node.id === id ? { ...node, ...update } : node) })

  switch (edit.type) {
    case 'add-node': {
      const { node } = edit
      if (document.nodes.length >= LIMITS.nodes) return failure('nodesLimit')
      if (!validId(node.id) || findNode(node.id)) return failure('invalidId')
      if (!NODE_TYPES.includes(node.type)) return failure('invalidType')
      if (!validTitle(node.title)) return failure('invalidTitle')
      if (!within(node.description, LIMITS.description)) return failure('invalidDescription')
      if (!validPosition(node.position)) return failure('invalidPosition')
      return success({ nodes: [...document.nodes, { ...node, position: { ...node.position } }] })
    }
    case 'move-node':
      if (!findNode(edit.id)) return failure('missingNode')
      if (!validPosition(edit.position)) return failure('invalidPosition')
      return replaceNode(edit.id, { position: { ...edit.position } })
    case 'edit-node':
      if (!findNode(edit.id)) return failure('missingNode')
      if (!validTitle(edit.title)) return failure('invalidTitle')
      if (!within(edit.description, LIMITS.description)) return failure('invalidDescription')
      return replaceNode(edit.id, { title: edit.title, description: edit.description || undefined })
    case 'delete-node':
      if (!findNode(edit.id)) return failure('missingNode')
      return success({
        nodes: document.nodes.filter((node) => node.id !== edit.id),
        edges: document.edges.filter((edge) => edge.source !== edit.id && edge.target !== edit.id),
      })
    case 'add-edge': {
      const { edge } = edit
      if (document.edges.length >= LIMITS.edges) return failure('edgesLimit')
      if (!validId(edge.id) || findEdge(edge.id)) return failure('invalidId')
      if (!findNode(edge.source) || !findNode(edge.target)) return failure('missingEndpoints')
      if (!within(edge.label, LIMITS.label)) return failure('invalidLabel')
      return success({ edges: [...document.edges, { ...edge }] })
    }
    case 'edit-edge':
      if (!findEdge(edit.id)) return failure('missingEdge')
      if (!within(edit.label, LIMITS.label)) return failure('invalidLabel')
      return success({
        edges: document.edges.map((edge) =>
          edge.id === edit.id ? { ...edge, label: edit.label || undefined } : edge),
      })
    case 'delete-edge':
      if (!findEdge(edit.id)) return failure('missingEdge')
      return success({ edges: document.edges.filter((edge) => edge.id !== edit.id) })
  }
}
