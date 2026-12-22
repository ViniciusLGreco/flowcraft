import { LIMITS, NODE_TYPES } from '../journey/document'
import type { JourneyDocument, JourneyEdge, JourneyNode, NodeType } from '../journey/document'

export type FileIssueCode = 'fileTooLarge' | 'fileEncoding' | 'fileSyntax' | 'fileFormat' |
  'fileVersion' | 'fileShape' | 'duplicateIds' | 'fileReference' | 'fileReadFailed'

export interface FileIssue {
  code: FileIssueCode
  path?: string
}

export type FileResult = { ok: true; document: JourneyDocument } | { ok: false; issue: FileIssue }

const encoder = new TextEncoder()
const validId = (value: unknown): value is string =>
  typeof value === 'string' && /^[a-zA-Z0-9_-]{1,64}$/.test(value)

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function objectWithKeys(value: unknown, keys: readonly string[]): value is Record<string, unknown> {
  return isRecord(value) && Object.keys(value).every((key) => keys.includes(key))
}

function isText(value: unknown, limit: number): value is string {
  return typeof value === 'string' && Array.from(value).length <= limit
}

function isTitle(value: unknown): value is string {
  return isText(value, LIMITS.title) && value.trim().length > 0
}

function isPosition(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && Math.abs(value) <= LIMITS.position
}

function decodeNode(value: unknown): JourneyNode | undefined {
  if (!objectWithKeys(value, ['id', 'type', 'title', 'description', 'position']) ||
      !validId(value.id) || !NODE_TYPES.includes(value.type as NodeType) || !isTitle(value.title) ||
      (value.description !== undefined && !isText(value.description, LIMITS.description)) ||
      !objectWithKeys(value.position, ['x', 'y']) || !isPosition(value.position.x) || !isPosition(value.position.y)) return

  return {
    id: value.id, type: value.type as NodeType, title: value.title,
    position: { x: value.position.x, y: value.position.y },
    ...(value.description === undefined ? {} : { description: value.description }),
  }
}

function decodeEdge(value: unknown): JourneyEdge | undefined {
  if (!objectWithKeys(value, ['id', 'source', 'target', 'label']) ||
      !validId(value.id) || !validId(value.source) || !validId(value.target) ||
      (value.label !== undefined && !isText(value.label, LIMITS.label))) return

  return {
    id: value.id, source: value.source, target: value.target,
    ...(value.label === undefined ? {} : { label: value.label }),
  }
}

const reject = (code: FileIssueCode, path?: string): FileResult => ({ ok: false, issue: { code, path } })

export function readJourneyJson(text: string): FileResult {
  if (text.length > LIMITS.fileBytes || encoder.encode(text).byteLength > LIMITS.fileBytes) return reject('fileTooLarge')
  let value: unknown
  try {
    value = JSON.parse(text)
  } catch {
    return reject('fileSyntax')
  }
  if (!isRecord(value)) return reject('fileShape')
  if (value.format !== 'flowcraft.journey') return reject('fileFormat')
  if (value.schemaVersion !== 1) return reject('fileVersion')
  if (!objectWithKeys(value, ['format', 'schemaVersion', 'id', 'title', 'description', 'nodes', 'edges'])) {
    return reject('fileShape')
  }
  if (!validId(value.id) || !isTitle(value.title) ||
      (value.description !== undefined && !isText(value.description, LIMITS.description))) return reject('fileShape')
  if (!Array.isArray(value.nodes) || value.nodes.length > LIMITS.nodes) return reject('fileShape', 'nodes')
  if (!Array.isArray(value.edges) || value.edges.length > LIMITS.edges) return reject('fileShape', 'edges')

  const nodes: JourneyNode[] = []
  const nodeIds = new Set<string>()
  for (const [index, item] of value.nodes.entries()) {
    const node = decodeNode(item)
    if (!node) return reject('fileShape', 'nodes[' + index + ']')
    if (nodeIds.has(node.id)) return reject('duplicateIds', 'nodes[' + index + '].id')
    nodeIds.add(node.id)
    nodes.push(node)
  }

  const edges: JourneyEdge[] = []
  const edgeIds = new Set<string>()
  for (const [index, item] of value.edges.entries()) {
    const edge = decodeEdge(item)
    if (!edge) return reject('fileShape', 'edges[' + index + ']')
    if (edgeIds.has(edge.id)) return reject('duplicateIds', 'edges[' + index + '].id')
    if (!nodeIds.has(edge.source)) return reject('fileReference', 'edges[' + index + '].source')
    if (!nodeIds.has(edge.target)) return reject('fileReference', 'edges[' + index + '].target')
    edgeIds.add(edge.id)
    edges.push(edge)
  }

  return {
    ok: true,
    document: {
      format: 'flowcraft.journey', schemaVersion: 1, id: value.id, title: value.title,
      ...(value.description === undefined ? {} : { description: value.description }),
      nodes, edges,
    },
  }
}

export async function readJourneyFile(file: Pick<File, 'size' | 'arrayBuffer'>): Promise<FileResult> {
  if (file.size > LIMITS.fileBytes) return reject('fileTooLarge')
  let bytes: ArrayBuffer
  try {
    bytes = await file.arrayBuffer()
  } catch {
    return reject('fileReadFailed')
  }
  if (bytes.byteLength > LIMITS.fileBytes) return reject('fileTooLarge')
  try {
    return readJourneyJson(new TextDecoder('utf-8', { fatal: true }).decode(bytes))
  } catch {
    return reject('fileEncoding')
  }
}

export const writeJourneyJson = (journey: JourneyDocument) => JSON.stringify(journey, null, 2) + '\n'
