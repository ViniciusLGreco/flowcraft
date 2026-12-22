import { describe, expect, it } from 'vitest'
import { createAppointmentExample } from '../../src/examples/appointment'
import type { JourneyDocument, JourneyEdge, NodeType } from '../../src/journey/document'
import {
  SIMULATION_STEP_LIMIT, currentChoices, currentVisit, stepCount, transitionSimulation,
} from '../../src/journey/simulation'
import type { OpenSimulation, SimulationEvent, SimulationIssueCode, SimulationState } from '../../src/journey/simulation'

const idle = { status: 'idle' } as const

function document(nodes: [string, NodeType][], edges: JourneyEdge[]): JourneyDocument {
  return {
    format: 'flowcraft.journey', schemaVersion: 1, id: 'fixture', title: 'Teste',
    nodes: nodes.map(([id, type]) => ({ id, type, title: id, position: { x: 0, y: 0 } })),
    edges,
  }
}

function open(state: SimulationState, event: SimulationEvent): OpenSimulation {
  const result = transitionSimulation(state, event)
  if (!result.ok) throw new Error(result.issue.code)
  if (result.state.status === 'idle') throw new Error('Expected an open simulation')
  return result.state
}

function advance(state: SimulationState, ...edgeIds: string[]) {
  return edgeIds.reduce((current, edgeId) => open(current, { type: 'advance', edgeId }), state as OpenSimulation)
}

function expectRejection(state: SimulationState, event: SimulationEvent, code: SimulationIssueCode) {
  const result = transitionSimulation(state, event)
  expect(result).toMatchObject({ ok: false, issue: { code } })
  expect(result.state).toBe(state)
}

const linear = () => document([['start', 'start'], ['step', 'step'], ['end', 'end']], [
  { id: 'continue', source: 'start', target: 'step' },
  { id: 'finish', source: 'step', target: 'end' },
])
const retry = () => document([['start', 'start'], ['try', 'decision'], ['end', 'end']], [
  { id: 'enter', source: 'start', target: 'try' },
  { id: 'loop', source: 'try', target: 'try', label: 'Outra vez' },
  { id: 'exit', source: 'try', target: 'end', label: 'Encerrar' },
])

describe('journey simulator', () => {
  it('starts at the unique start, records node and edge IDs, and completes a linear journey', () => {
    const first = open(idle, { type: 'start', journey: linear() })
    expect(currentVisit(first)).toEqual({ nodeId: 'start' })
    expect(stepCount(first)).toBe(0)
    expect(currentChoices(first).map((edge) => edge.id)).toEqual(['continue'])
    const result = advance(first, 'continue', 'finish')
    expect(result.status).toBe('completed')
    expect(result.trail).toEqual([
      { nodeId: 'start' },
      { nodeId: 'step', via: { edgeId: 'continue', label: undefined } },
      { nodeId: 'end', via: { edgeId: 'finish', label: undefined } },
    ])
    expect(first.trail).toHaveLength(1)
    expect(currentChoices(result)).toEqual([])
  })

  it('uses choices in connection order and permits both endings', () => {
    const first = open(idle, { type: 'start', journey: createAppointmentExample() })
    const decision = advance(first, 'enter', 'inspect')
    expect(currentChoices(decision).map((edge) => [edge.id, edge.label])).toEqual([['yes', 'Sim'], ['no', 'Não']])
    expect(currentVisit(advance(decision, 'yes', 'finish')).nodeId).toBe('rescheduled')
    expect(currentVisit(advance(decision, 'no', 'keep')).nodeId).toBe('kept')
  })

  it('retains repeated visits to nodes and edges in cycles that allow an exit', () => {
    const first = open(idle, { type: 'start', journey: retry() })
    const final = advance(first, 'enter', 'loop', 'loop', 'exit')
    expect(final.status).toBe('completed')
    expect(final.trail.map((visit) => visit.nodeId)).toEqual(['start', 'try', 'try', 'try', 'end'])
    expect(final.trail.flatMap((visit) => 'via' in visit ? [visit.via.edgeId] : [])).toEqual(['enter', 'loop', 'loop', 'exit'])
  })

  it('rejects unknown, non-outgoing, idle and post-completion transitions without changing state', () => {
    expectRejection(idle, { type: 'advance', edgeId: 'continue' }, 'simulationNotOpen')
    const first = open(idle, { type: 'start', journey: linear() })
    expectRejection(first, { type: 'advance', edgeId: 'missing' }, 'invalidTransition')
    expectRejection(first, { type: 'advance', edgeId: 'finish' }, 'invalidTransition')
    expectRejection(first, { type: 'start', journey: linear() }, 'simulationAlreadyOpen')
    const final = advance(first, 'continue', 'finish')
    expectRejection(final, { type: 'advance', edgeId: 'finish' }, 'simulationFinished')
  })

  it('restarts from the start after completion and ends from either open state', () => {
    const first = open(idle, { type: 'start', journey: linear() })
    const running = advance(first, 'continue')
    const completed = advance(running, 'finish')
    for (const state of [running, completed]) {
      const restarted = open(state, { type: 'restart' })
      expect(restarted.trail).toEqual([{ nodeId: 'start' }])
      expect(restarted.status).toBe('running')
      expect(transitionSimulation(state, { type: 'end' })).toEqual({ ok: true, state: idle })
    }
    expectRejection(idle, { type: 'restart' }, 'simulationNotOpen')
    expectRejection(idle, { type: 'end' }, 'simulationNotOpen')
  })

  it('caps a loop at 200 transitions, keeps the complete trail and allows restart or end', () => {
    const first = open(idle, { type: 'start', journey: retry() })
    const saturated = advance(first, 'enter', ...Array<string>(SIMULATION_STEP_LIMIT - 1).fill('loop'))
    expect(stepCount(saturated)).toBe(SIMULATION_STEP_LIMIT)
    expect(saturated.trail).toHaveLength(SIMULATION_STEP_LIMIT + 1)
    expect(saturated.status).toBe('running')
    expect(currentChoices(saturated)).toEqual([])
    expectRejection(saturated, { type: 'advance', edgeId: 'exit' }, 'simulationStepLimit')
    expect(stepCount(open(saturated, { type: 'restart' }))).toBe(0)
    expect(transitionSimulation(saturated, { type: 'end' })).toEqual({ ok: true, state: idle })
  })

  it('counts an ending reached on the last allowed transition as completed', () => {
    const first = open(idle, { type: 'start', journey: retry() })
    const final = advance(first, 'enter', ...Array<string>(SIMULATION_STEP_LIMIT - 2).fill('loop'), 'exit')
    expect(stepCount(final)).toBe(SIMULATION_STEP_LIMIT)
    expect(final.status).toBe('completed')
  })

  it('allows a disconnected end with a warning and uses edge IDs for parallel choices', () => {
    const original = retry()
    original.nodes.push({ id: 'draft', type: 'end', title: 'Rascunho', position: { x: 3, y: 3 } })
    original.edges.push({ id: 'different', source: 'try', target: 'end', label: 'Confirmar' })
    const first = open(idle, { type: 'start', journey: original })
    const final = advance(first, 'enter', 'different')
    expect(currentVisit(final)).toMatchObject({ nodeId: 'end', via: { edgeId: 'different', label: 'Confirmar' } })
  })
})

describe('simulation start checks', () => {
  const scenarios: [SimulationIssueCode, (journey: JourneyDocument) => void][] = [
    ['missingStart', (journey) => { journey.nodes[0].type = 'step' }],
    ['multipleStarts', (journey) => { journey.nodes[2].type = 'start' }],
    ['duplicateIds', (journey) => { journey.edges[1].id = journey.edges[0].id }],
    ['simulationMissingTarget', (journey) => { journey.edges[1].target = 'missing' }],
    ['startHasEntry', (journey) => { journey.edges.push({ id: 'back', source: 'step', target: 'start' }) }],
    ['singleExitRequired', (journey) => { journey.edges.pop() }],
    ['multipleExitsRequired', (journey) => { journey.nodes[1].type = 'decision' }],
    ['terminalHasExits', (journey) => { journey.edges.push({ id: 'after', source: 'end', target: 'step' }) }],
    ['noReachableEnd', (journey) => { journey.edges[1].target = 'step' }],
  ]

  it.each(scenarios)('rejects %s before opening the session', (code, modify) => {
    const journey = linear()
    modify(journey)
    expectRejection(idle, { type: 'start', journey }, code)
  })

  it.each(['', 'OUTRA VEZ', ' Outra Vez  '])('rejects the ambiguous label %j', (label) => {
    const journey = retry()
    journey.edges[2].label = label
    expectRejection(idle, { type: 'start', journey }, 'invalidChoiceLabels')
  })

  it('rejects a reachable trap even when a different branch can end', () => {
    const journey = retry()
    journey.nodes.push({ id: 'trap', type: 'step', title: 'Ciclo fechado', position: { x: 3, y: 3 } })
    journey.edges[1].target = 'trap'
    journey.edges.push({ id: 'repeat', source: 'trap', target: 'trap' })
    const result = transitionSimulation(idle, { type: 'start', journey })
    expect(result).toMatchObject({ ok: false, issue: { code: 'branchWithoutEnd', nodeId: 'trap' } })
    expect(result.state).toBe(idle)
  })
})
