import { expect, it } from 'vitest'
import { createAppointmentExample } from '../../src/examples/appointment'
import { useStudio } from '../../src/studio/useStudio'

it('locks all committed edits during running and completed, then restores the previous editor selection', () => {
  const studio = useStudio(createAppointmentExample())
  studio.select({ kind: 'node', id: 'availability' })
  const original = studio.journey.value
  expect(studio.run({ type: 'start' })).toBe(true)
  expect(studio.addNode('step', 'Teste')).toBeUndefined()
  expect(studio.addEdge('start', 'sms')).toBe(false)
  expect(studio.commit({ type: 'move-node', id: 'start', position: { x: 100, y: 0 } })).toBe(false)
  expect(studio.commit({ type: 'edit-node', id: 'start', title: 'Outro título' })).toBe(false)
  expect(studio.remove({ kind: 'edge', id: 'enter' })).toBe(false)
  for (const edgeId of ['enter', 'inspect', 'yes', 'finish']) {
    expect(studio.run({ type: 'advance', edgeId })).toBe(true)
  }
  expect(studio.session.value?.status).toBe('completed')
  expect(studio.remove({ kind: 'node', id: 'sms' })).toBe(false)
  studio.select(null)
  expect(studio.journey.value).toBe(original)
  expect(studio.run({ type: 'end' })).toBe(true)
  expect(studio.selection.value).toEqual({ kind: 'node', id: 'availability' })
  expect(studio.remove({ kind: 'node', id: 'sms' })).toBe(true)
})
