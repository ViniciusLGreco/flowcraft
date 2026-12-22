import type { JourneyDocument, JourneyEdge } from './document'
import { indexJourney, normalizeChoiceLabel, reachableNodes } from './graph'

export interface DiagnosticTarget {
  kind: 'node' | 'edge'
  id: string
}

export type BlockingCode =
  | 'duplicateIds' | 'missingStart' | 'multipleStarts' | 'startHasEntry'
  | 'simulationMissingTarget' | 'missingConnectionSource' | 'singleExitRequired'
  | 'multipleExitsRequired' | 'invalidChoiceLabels' | 'terminalHasExits'
  | 'noReachableEnd' | 'branchWithoutEnd'

export type Diagnostic = {
  target?: DiagnosticTarget
  nodeId?: string
} & (
  | { code: BlockingCode; severity: 'error' }
  | { code: 'unreachableNode'; severity: 'warning' }
)

export function inspectJourney(journey: JourneyDocument) {
  const graph = indexJourney(journey)
  const errors: Diagnostic[] = []
  const warnings: Diagnostic[] = []
  const nodeTarget = (id: string): DiagnosticTarget => ({ kind: 'node', id })
  const edgeTarget = (id: string): DiagnosticTarget => ({ kind: 'edge', id })
  const report = (code: BlockingCode, target?: DiagnosticTarget, nodeId?: string) =>
    errors.push({ code, severity: 'error', target, nodeId })

  if (graph.nodes.size !== journey.nodes.length ||
      new Set(journey.edges.map((edge) => edge.id)).size !== journey.edges.length) report('duplicateIds')

  const starts = journey.nodes.filter((node) => node.type === 'start')
  const startId = starts.length === 1 ? starts[0].id : undefined
  if (!starts.length) report('missingStart')
  if (starts.length > 1) {
    for (const start of starts.slice(1)) report('multipleStarts', nodeTarget(start.id), start.id)
  }

  for (const edge of journey.edges) {
    if (!graph.nodes.has(edge.source)) report('missingConnectionSource', edgeTarget(edge.id), edge.target)
    if (!graph.nodes.has(edge.target)) report('simulationMissingTarget', edgeTarget(edge.id), edge.source)
  }

  for (const node of graph.nodes.values()) {
    const { id, type } = node
    const exits = graph.outgoing.get(id) ?? []
    if (type === 'start' && graph.incoming.get(id)?.length) report('startHasEntry', nodeTarget(id), id)
    if ((type === 'start' || type === 'step') && exits.length !== 1) report('singleExitRequired', nodeTarget(id), id)
    if (type === 'end' && exits.length) report('terminalHasExits', nodeTarget(id), id)
    if (type !== 'decision') continue

    if (exits.length < 2) report('multipleExitsRequired', nodeTarget(id), id)
    const labels = new Map<string, Readonly<JourneyEdge>>()
    for (const edge of exits) {
      const label = normalizeChoiceLabel(edge.label ?? '')
      if (!label || labels.has(label)) report('invalidChoiceLabels', edgeTarget(edge.id), id)
      else labels.set(label, edge)
    }
  }

  if (startId !== undefined) {
    const reachable = reachableNodes([startId], (id) =>
      graph.nodes.get(id)?.type === 'end' ? [] : (graph.outgoing.get(id) ?? [])
        .map((edge) => edge.target).filter((target) => graph.nodes.has(target)))
    const endings = [...reachable].filter((id) => graph.nodes.get(id)?.type === 'end')
    if (!endings.length) report('noReachableEnd', nodeTarget(startId), startId)
    else {
      const canEnd = reachableNodes(endings, (id) => (graph.incoming.get(id) ?? [])
        .map((edge) => edge.source)
        .filter((source) => reachable.has(source) && graph.nodes.get(source)?.type !== 'end'))
      for (const id of reachable) {
        if (!canEnd.has(id)) report('branchWithoutEnd', nodeTarget(id), id)
      }
    }

    for (const id of graph.nodes.keys()) {
      if (!reachable.has(id)) warnings.push({ code: 'unreachableNode', severity: 'warning', target: nodeTarget(id), nodeId: id })
    }
  }

  return { graph, startId, diagnostics: [...errors, ...warnings] }
}
