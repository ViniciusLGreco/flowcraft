import { describe, expect, it } from 'vitest'
import { createAppointmentExample } from '../../src/examples/appointment'
import { inspectJourney } from '../../src/journey/validation'
import { transitionSimulation } from '../../src/journey/simulation'

describe('shared structural inspection', () => {
  it('reports a disconnected end as a locatable warning and still starts simulation', () => {
    const journey = createAppointmentExample()
    expect(inspectJourney(journey).diagnostics).toEqual([
      { code: 'unreachableNode', severity: 'warning', target: { kind: 'node', id: 'sms' }, nodeId: 'sms' },
    ])
    expect(transitionSimulation({ status: 'idle' }, { type: 'start', journey }).ok).toBe(true)
  })

  it('reports a disconnected incomplete step as a warning and a local structural error', () => {
    const journey = createAppointmentExample()
    journey.nodes.find((node) => node.id === 'sms')!.type = 'step'
    expect(inspectJourney(journey).diagnostics).toMatchObject([
      { code: 'singleExitRequired', severity: 'error', nodeId: 'sms' },
      { code: 'unreachableNode', severity: 'warning', nodeId: 'sms' },
    ])
    expect(transitionSimulation({ status: 'idle' }, { type: 'start', journey })).toMatchObject({
      ok: false, issue: { code: 'singleExitRequired', nodeId: 'sms' },
    })
  })

  it('spots a reachable closed branch even when the success path can reach a final', () => {
    const journey = createAppointmentExample()
    journey.edges.find((edge) => edge.id === 'return')!.target = 'retry'
    journey.edges.find((edge) => edge.id === 'keep')!.target = 'retry'
    const issues = inspectJourney(journey).diagnostics
    expect(issues).toContainEqual({
      severity: 'error', code: 'branchWithoutEnd', nodeId: 'retry', target: { kind: 'node', id: 'retry' },
    })
    expect(issues).not.toContainEqual(expect.objectContaining({ code: 'noReachableEnd' }))
    journey.edges.find((edge) => edge.id === 'keep')!.target = 'kept'
    expect(inspectJourney(journey).diagnostics.every((issue) => issue.severity === 'warning')).toBe(true)
  })

  it('stops reachability at terminal nodes and does not use their invalid outgoing connections', () => {
    const journey = createAppointmentExample()
    journey.edges.push({ id: 'invalid', source: 'kept', target: 'sms' })
    expect(inspectJourney(journey).diagnostics).toMatchObject([
      { severity: 'error', code: 'terminalHasExits', nodeId: 'kept' },
      { severity: 'warning', code: 'unreachableNode', nodeId: 'sms' },
    ])
  })

  it('points ambiguity to the connection and compares labels independently of locale', () => {
    const journey = createAppointmentExample()
    journey.edges.find((edge) => edge.id === 'yes')!.label = 'NÃo'
    journey.edges.find((edge) => edge.id === 'no')!.label = '  Na\u0303o '
    expect(inspectJourney(journey).diagnostics[0]).toMatchObject({
      code: 'invalidChoiceLabels', severity: 'error', target: { kind: 'edge', id: 'no' },
    })
  })

  it('suppresses reachability warnings when there is no unambiguous start', () => {
    const journey = createAppointmentExample()
    journey.nodes[0].type = 'step'
    expect(inspectJourney(journey).diagnostics).toEqual([
      { code: 'missingStart', severity: 'error', target: undefined, nodeId: undefined },
    ])
  })
})
