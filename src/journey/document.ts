export const NODE_TYPES = ['start', 'step', 'decision', 'end'] as const
export type NodeType = (typeof NODE_TYPES)[number]

export const LIMITS = {
  nodes: 100,
  edges: 250,
  position: 100_000,
  title: 120,
  description: 500,
  label: 80,
  fileBytes: 1024 * 1024,
} as const

export interface Point {
  x: number
  y: number
}

export interface JourneyNode {
  id: string
  type: NodeType
  title: string
  position: Point
  description?: string
}

export interface JourneyEdge {
  id: string
  source: string
  target: string
  label?: string
}

export interface JourneyDocument {
  format: 'flowcraft.journey'
  schemaVersion: 1
  id: string
  title: string
  description?: string
  nodes: JourneyNode[]
  edges: JourneyEdge[]
}
