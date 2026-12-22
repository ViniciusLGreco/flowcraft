import type { JourneyDocument, JourneyEdge, JourneyNode } from './document'

export interface JourneyGraph {
  nodes: ReadonlyMap<string, Readonly<JourneyNode>>
  outgoing: ReadonlyMap<string, readonly Readonly<JourneyEdge>[]>
  incoming: ReadonlyMap<string, readonly Readonly<JourneyEdge>[]>
}

export function indexJourney(journey: JourneyDocument): JourneyGraph {
  const nodes = new Map(journey.nodes.map((node) => [node.id, node]))
  const outgoing = new Map<string, JourneyEdge[]>()
  const incoming = new Map<string, JourneyEdge[]>()

  for (const edge of journey.edges) {
    const exits = outgoing.get(edge.source) ?? []
    exits.push(edge)
    outgoing.set(edge.source, exits)
    const entries = incoming.get(edge.target) ?? []
    entries.push(edge)
    incoming.set(edge.target, entries)
  }

  return { nodes, outgoing, incoming }
}

export function reachableNodes(
  seeds: Iterable<string>,
  neighbors: (id: string) => Iterable<string>,
): Set<string> {
  const visited = new Set(seeds)
  const queue = [...visited]
  for (let index = 0; index < queue.length; index++) {
    for (const id of neighbors(queue[index])) {
      if (visited.has(id)) continue
      visited.add(id)
      queue.push(id)
    }
  }
  return visited
}

export const normalizeChoiceLabel = (label: string) => label.trim().normalize('NFC').toLowerCase()
