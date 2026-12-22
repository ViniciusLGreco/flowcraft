import { describe, expect, it, vi } from 'vitest'
import { createAppointmentExample } from '../../src/examples/appointment'
import { LIMITS } from '../../src/journey/document'
import { readJourneyFile, readJourneyJson, writeJourneyJson } from '../../src/storage/journeyJson'

describe('JSON v1 boundary', () => {
  it('round-trips authored text, graph order and positions without changing the versioned document', () => {
    const journey = createAppointmentExample()
    journey.nodes[0].title = 'Início <em>texto</em> 🧭'
    journey.nodes[0].position = { x: -45.75, y: 97 }
    expect(readJourneyJson(writeJourneyJson(journey))).toEqual({ ok: true, document: journey })
  })

  it('accepts an incomplete graph while enforcing file integrity', () => {
    const journey = createAppointmentExample()
    journey.edges = []
    expect(readJourneyJson(writeJourneyJson(journey)).ok).toBe(true)
    journey.edges.push({ id: 'missing', source: 'start', target: 'absent' })
    expect(readJourneyJson(writeJourneyJson(journey))).toEqual({
      ok: false, issue: { code: 'fileReference', path: 'edges[0].target' },
    })
  })

  it('rejects malformed, wrong-format and future-version files prior to editor activation', () => {
    const journey = createAppointmentExample()
    expect(readJourneyJson('{')).toMatchObject({ ok: false, issue: { code: 'fileSyntax' } })
    expect(readJourneyJson(JSON.stringify({ ...journey, format: 'other' }))).toMatchObject({ ok: false, issue: { code: 'fileFormat' } })
    expect(readJourneyJson(JSON.stringify({ ...journey, schemaVersion: 2, futureField: true })))
      .toMatchObject({ ok: false, issue: { code: 'fileVersion' } })
  })

  it('rejects unknown fields and duplicate entity IDs', () => {
    const journey = createAppointmentExample()
    expect(readJourneyJson(JSON.stringify({ ...journey, extra: true }))).toMatchObject({ ok: false, issue: { code: 'fileShape' } })
    const invalidNode = { ...journey.nodes[0], title: null }
    expect(readJourneyJson(JSON.stringify({ ...journey, nodes: [invalidNode] })))
      .toMatchObject({ ok: false, issue: { code: 'fileShape', path: 'nodes[0]' } })
    journey.edges.push({ ...journey.edges[0] })
    expect(readJourneyJson(writeJourneyJson(journey))).toMatchObject({ ok: false, issue: { code: 'duplicateIds' } })
  })

  it('enforces document counts and byte limits before reading oversized files', async () => {
    const journey = createAppointmentExample()
    const nodes = Array.from({ length: LIMITS.nodes }, (_, index) => ({ ...journey.nodes[0], id: 'node-' + index }))
    const edges = Array.from({ length: LIMITS.edges }, (_, index) => ({ id: 'edge-' + index, source: 'node-0', target: 'node-1' }))
    const maximum = { ...journey, nodes, edges }
    expect(readJourneyJson(writeJourneyJson(maximum)).ok).toBe(true)
    expect(readJourneyJson(writeJourneyJson({ ...maximum, nodes: [...nodes, journey.nodes[0]] })))
      .toMatchObject({ ok: false, issue: { path: 'nodes' } })
    expect(readJourneyJson(writeJourneyJson({ ...maximum, edges: [...edges, journey.edges[0]] })))
      .toMatchObject({ ok: false, issue: { path: 'edges' } })
    const arrayBuffer = vi.fn()
    expect(await readJourneyFile({ size: LIMITS.fileBytes + 1, arrayBuffer })).toMatchObject({ ok: false, issue: { code: 'fileTooLarge' } })
    expect(arrayBuffer).not.toHaveBeenCalled()
    const source = writeJourneyJson(journey)
    const remainingBytes = LIMITS.fileBytes - new TextEncoder().encode(source).byteLength
    const padded = source + ' '.repeat(remainingBytes)
    expect(readJourneyJson(padded).ok).toBe(true)
    expect(readJourneyJson(padded + ' ')).toMatchObject({ ok: false, issue: { code: 'fileTooLarge' } })
  })

  it('rejects invalid UTF-8 and returns readable file I/O failures', async () => {
    const bytes = new Uint8Array([0xc3, 0x28])
    expect(await readJourneyFile({ size: bytes.length, arrayBuffer: async () => bytes.buffer }))
      .toMatchObject({ ok: false, issue: { code: 'fileEncoding' } })
    expect(await readJourneyFile({ size: 1, arrayBuffer: async () => { throw Error('simulated failure') } }))
      .toMatchObject({ ok: false, issue: { code: 'fileReadFailed' } })
  })
})
