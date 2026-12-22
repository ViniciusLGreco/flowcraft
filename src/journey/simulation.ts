import type { JourneyDocument, JourneyEdge } from './document'
import type { JourneyGraph } from './graph'
import { inspectJourney } from './validation'
import type { BlockingCode } from './validation'

export const SIMULATION_STEP_LIMIT = 200

export type SimulationIssueCode =
  | BlockingCode
  | 'simulationAlreadyOpen' | 'simulationNotOpen' | 'simulationFinished'
  | 'invalidTransition' | 'simulationStepLimit'

export interface SimulationIssue {
  code: SimulationIssueCode
  nodeId?: string
}

interface SimulationPlan extends JourneyGraph {
  startId: string
}

export type SimulationVisit =
  | { nodeId: string }
  | { nodeId: string; via: { edgeId: string; label?: string } }

export interface OpenSimulation {
  status: 'running' | 'completed'
  plan: SimulationPlan
  trail: readonly [SimulationVisit, ...SimulationVisit[]]
}

export type SimulationState = { status: 'idle' } | OpenSimulation

export type SimulationEvent =
  | { type: 'start'; journey: JourneyDocument }
  | { type: 'advance'; edgeId: string }
  | { type: 'restart' }
  | { type: 'end' }

export type SimulationResult =
  | { ok: true; state: SimulationState }
  | { ok: false; state: SimulationState; issue: SimulationIssue }

type Preparation = { ok: true; plan: SimulationPlan } | { ok: false; issue: SimulationIssue }

function prepareSimulation(journey: JourneyDocument): Preparation {
  const { graph, startId, diagnostics } = inspectJourney(journey)
  const blocker = diagnostics.find((issue) => issue.severity === 'error')
  if (blocker?.severity === 'error') return { ok: false, issue: { code: blocker.code, nodeId: blocker.nodeId } }
  if (startId === undefined) return { ok: false, issue: { code: 'missingStart' } }
  return { ok: true, plan: { ...graph, startId } }
}

export function currentVisit(state: OpenSimulation): SimulationVisit {
  return state.trail[state.trail.length - 1]
}

export function stepCount(state: OpenSimulation): number {
  return state.trail.length - 1
}

export function canAdvance(state: OpenSimulation): boolean {
  return state.status === 'running' && stepCount(state) < SIMULATION_STEP_LIMIT
}

export function currentChoices(state: OpenSimulation): readonly Readonly<JourneyEdge>[] {
  return canAdvance(state) ? state.plan.outgoing.get(currentVisit(state).nodeId) ?? [] : []
}

function initialState(plan: SimulationPlan): OpenSimulation {
  return { status: 'running', plan, trail: [{ nodeId: plan.startId }] }
}

export function transitionSimulation(state: SimulationState, event: SimulationEvent): SimulationResult {
  const accept = (next: SimulationState): SimulationResult => ({ ok: true, state: next })
  const reject = (code: SimulationIssueCode, nodeId?: string): SimulationResult =>
    ({ ok: false, state, issue: { code, nodeId } })

  if (event.type === 'start') {
    if (state.status !== 'idle') return reject('simulationAlreadyOpen')
    const setup = prepareSimulation(event.journey)
    return setup.ok ? accept(initialState(setup.plan)) : { ...setup, state }
  }

  if (state.status === 'idle') return reject('simulationNotOpen')
  if (event.type === 'end') return accept({ status: 'idle' })
  if (event.type === 'restart') return accept(initialState(state.plan))
  const { nodeId } = currentVisit(state)
  if (state.status === 'completed') return reject('simulationFinished', nodeId)
  if (!canAdvance(state)) return reject('simulationStepLimit', nodeId)

  const choice = currentChoices(state).find((edge) => edge.id === event.edgeId)
  const target = choice && state.plan.nodes.get(choice.target)
  if (!choice || !target) return reject('invalidTransition', nodeId)
  return accept({
    status: target.type === 'end' ? 'completed' : 'running',
    plan: state.plan,
    trail: [...state.trail, { nodeId: target.id, via: { edgeId: choice.id, label: choice.label } }],
  })
}
