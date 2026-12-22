import type { Edge, Node } from '@xyflow/vue'
import { MarkerType } from '@xyflow/vue'
import type { JourneyDocument, JourneyNode, Point } from '../../journey/document'
import type { Selection, SimulationPath } from '../useStudio'
import { t } from '../../i18n/locale'

export type AtlasNode = Node<{ kind: JourneyNode['type']; title: string; isolated: boolean; ports: string[]; route?: 'current' | 'visited' }, 'atlas'>
export type AtlasEdge = Edge<{ returnRoute: boolean; lane: number; route?: 'latest' | 'visited'; traceStep?: number }, 'atlas'>

export function project(
  journey: JourneyDocument,
  selection: Selection | null,
  dragging: ReadonlyMap<string, Point>,
  path?: SimulationPath,
) {
  const points = new Map(journey.nodes.map((node) => [node.id, dragging.get(node.id) ?? node.position]))
  const ports = new Map(journey.nodes.map((node) => [node.id, new Set<string>()]))
  const connections = new Map<string, number>()
  const branches = new Set(journey.edges.flatMap((edge) => {
    const from = points.get(edge.source)
    const to = points.get(edge.target)
    return from && to && to.y >= from.y + 65 && Math.abs(to.x - from.x) >= 50 ? [edge.source] : []
  }))
  const edges: AtlasEdge[] = []

  for (const edge of journey.edges) {
    const from = points.get(edge.source)
    const to = points.get(edge.target)
    if (!from || !to) continue

    const returnRoute = edge.source === edge.target || to.y < from.y - 45
    const falls = to.y >= from.y + 65
    const vertical = falls && !returnRoute
    const leftward = Math.abs(to.y - from.y) < 65 && to.x < from.x - 80
    const sourceHandle = vertical ? (Math.abs(to.x - from.x) < 50 && branches.has(edge.source) ? 'out-bottom-alt' : 'out-bottom') :
      leftward && !returnRoute ? 'out-left' : 'out-right'
    const targetHandle = vertical || returnRoute ? 'in-top' : leftward ? 'in-right' : 'in-left'
    const key = JSON.stringify([edge.source, edge.target])
    const lane = connections.get(key) ?? 0
    connections.set(key, lane + 1)
    ports.get(edge.source)?.add(sourceHandle)
    ports.get(edge.target)?.add(targetHandle)
    const selected = !path && selection?.kind === 'edge' && selection.id === edge.id
    const route = path?.latestEdgeId === edge.id ? 'latest' : path?.visitedEdges.has(edge.id) ? 'visited' : undefined
    edges.push({
      ...edge, type: 'atlas', sourceHandle, targetHandle, selected,
      data: { returnRoute, lane, route, traceStep: route === 'latest' ? path?.step : undefined },
      markerEnd: { type: MarkerType.ArrowClosed, color: selected || route ? 'var(--accent)' : 'var(--edge)', markerUnits: 'userSpaceOnUse', width: 20, height: 20 },
      ariaLabel: [edge.label || t('connection'), route && t('visitedMapEdge')].filter(Boolean).join(' · '),
    })
  }

  const nodes: AtlasNode[] = journey.nodes.map((node) => {
    const connected = ports.get(node.id) ?? new Set<string>()
    const route = path?.currentId === node.id ? 'current' : path?.visitedNodes.has(node.id) ? 'visited' : undefined
    const routeLabel = route ? t(route === 'current' ? 'currentMapNode' : 'visitedMapNode') : ''
    return {
      id: node.id,
      type: 'atlas',
      position: { ...node.position, ...dragging.get(node.id) },
      data: { kind: node.type, title: node.title, isolated: connected.size === 0, ports: [...connected], route },
      selected: !path && selection?.kind === 'node' && selection.id === node.id,
      ariaLabel: [t(node.type) + ': ' + node.title, routeLabel].filter(Boolean).join(' · '),
      domAttributes: { 'aria-roledescription': t(node.type), 'aria-current': route === 'current' ? 'step' : undefined },
    }
  })
  return { nodes, edges }
}
