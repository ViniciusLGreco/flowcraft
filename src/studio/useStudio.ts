import { computed, ref, shallowRef } from 'vue'
import { applyEdit } from '../journey/editing'
import type { Edit, EditError } from '../journey/editing'
import type { JourneyDocument, NodeType, Point } from '../journey/document'
import { inspectJourney } from '../journey/validation'
import type { MessageKey } from '../i18n/messages'
import { currentVisit, transitionSimulation } from '../journey/simulation'
import type { SimulationEvent, SimulationIssue, SimulationState } from '../journey/simulation'

export type Selection = { kind: 'node' | 'edge'; id: string }

export interface SimulationPath {
  currentId: string
  visitedNodes: ReadonlySet<string>
  visitedEdges: ReadonlySet<string>
  latestEdgeId?: string
  step: number
}

export function useStudio(initial: JourneyDocument) {
  const journey = shallowRef(initial)
  const selection = ref<Selection | null>(null)
  const inspection = computed(() => inspectJourney(journey.value))
  const error = ref<EditError | null>(null)
  const status = ref<MessageKey | null>(null)
  const simulation = shallowRef<SimulationState>({ status: 'idle' })
  const simulationIssue = shallowRef<SimulationIssue | null>(null)
  const session = computed(() => simulation.value.status === 'idle' ? null : simulation.value)
  const path = computed<SimulationPath | undefined>(() => {
    if (!session.value) return
    const visit = currentVisit(session.value)
    return {
      currentId: visit.nodeId,
      visitedNodes: new Set(session.value.trail.map((entry) => entry.nodeId)),
      visitedEdges: new Set(session.value.trail.flatMap((entry) => 'via' in entry ? [entry.via.edgeId] : [])),
      latestEdgeId: 'via' in visit ? visit.via.edgeId : undefined,
      step: session.value.trail.length - 1,
    }
  })
  const node = computed(() => selection.value?.kind === 'node'
    ? journey.value.nodes.find((item) => item.id === selection.value?.id) : undefined)
  const edge = computed(() => selection.value?.kind === 'edge'
    ? journey.value.edges.find((item) => item.id === selection.value?.id) : undefined)

  function select(next: Selection | null) {
    if (session.value) return
    if (next?.kind === selection.value?.kind && next?.id === selection.value?.id) return
    selection.value = next
    error.value = null
  }

  function commit(operation: Edit, message?: MessageKey) {
    if (session.value) return false
    simulationIssue.value = null
    status.value = null
    const result = applyEdit(journey.value, operation)
    if (!result.ok) {
      error.value = result.code
      return false
    }
    error.value = null
    journey.value = result.document
    status.value = message ?? null
    return true
  }

  function addNode(type: NodeType, title: string, origin?: Point) {
    const id = crypto.randomUUID()
    const position = { ...(origin ?? node.value?.position ?? { x: 32, y: 75 }) }
    const occupied = () => journey.value.nodes.some((item) =>
      Math.abs(item.position.x - position.x) < 190 && Math.abs(item.position.y - position.y) < 92)
    while (occupied()) position.y += 112
    if (commit({ type: 'add-node', node: { id, type, title, position } }, 'nodeAdded')) {
      select({ kind: 'node', id })
      return id
    }
  }

  function addEdge(source: string, target: string, label?: string) {
    const id = crypto.randomUUID()
    const hasEdge = commit({ type: 'add-edge', edge: { id, source, target, label: label || undefined } }, 'edgeAdded')
    if (hasEdge) select({ kind: 'edge', id })
    return hasEdge
  }

  function remove(item: Selection) {
    const operation = item.kind === 'node' ? 'delete-node' : 'delete-edge'
    if (commit({ type: operation, id: item.id }, item.kind === 'node' ? 'nodeRemoved' : 'edgeRemoved')) {
      select(null)
      return true
    }
    return false
  }

  function replaceDocument(next: JourneyDocument) {
    if (session.value) return false
    selection.value = null
    simulationIssue.value = null
    error.value = null
    status.value = null
    journey.value = next
    return true
  }

  function run(event: Exclude<SimulationEvent, { type: 'start' }> | { type: 'start' }) {
    const result = transitionSimulation(simulation.value, event.type === 'start'
      ? { ...event, journey: journey.value } : event)
    simulationIssue.value = result.ok ? null : result.issue
    simulation.value = result.state
    return result.ok
  }

  return { journey, inspection, selection, node, edge, error, status, session, path, simulationIssue, select, commit, addNode, addEdge, remove, replaceDocument, run }
}
