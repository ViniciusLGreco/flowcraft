import { describe, expect, it, vi } from 'vitest'
import { createAppointmentExample } from '../../src/examples/appointment'
import { DRAFT_KEY, readDraft, writeDraft } from '../../src/storage/localDraft'
import type { DraftWrite } from '../../src/storage/localDraft'
import { writeJourneyJson } from '../../src/storage/journeyJson'

const raw = writeJourneyJson(createAppointmentExample())
const latest = writeJourneyJson({ ...createAppointmentExample(), title: 'Outra revisão' })

function store(initial: string | null) {
  let current = initial
  return {
    getItem: vi.fn(() => current),
    setItem: vi.fn((_: string, value: string) => { current = value }),
  }
}

describe('local draft storage', () => {
  it('restores the saved v1 file and preserves an unsupported or corrupt original', () => {
    expect(readDraft(store(null))).toEqual({ state: 'empty', raw: null })
    expect(readDraft(store(raw))).toMatchObject({ state: 'saved', raw })
    const invalid = store('{')
    expect(readDraft(invalid)).toMatchObject({ state: 'recovery', raw: '{', issue: { code: 'fileSyntax' } })
    expect(invalid.setItem).not.toHaveBeenCalled()
  })

  it('writes one complete snapshot and refuses a competing value', async () => {
    const storage = store(null)
    expect(await writeDraft(storage, null, raw, () => true)).toBe('saved')
    expect(storage.setItem).toHaveBeenCalledExactlyOnceWith(DRAFT_KEY, raw)
    expect(await writeDraft(storage, null, latest, () => true)).toBe('conflict')
    expect(storage.getItem()).toBe(raw)
  })

  it('checks the revision and complete baseline within the lock', async () => {
    const storage = store(null)
    let run: (() => DraftWrite) | undefined
    const lock = (work: () => DraftWrite) => new Promise<DraftWrite>((resolve) => { run = () => { const result = work(); resolve(result); return result } })
    let current = true
    const obsolete = writeDraft(storage, null, raw, () => current, lock)
    current = false
    run?.()
    expect(await obsolete).toBe('obsolete')
    expect(storage.setItem).not.toHaveBeenCalled()

    const queued = writeDraft(storage, null, raw, () => true, lock)
    storage.setItem(DRAFT_KEY, latest)
    run?.()
    expect(await queued).toBe('conflict')
    expect(storage.getItem()).toBe(latest)
  })

  it('leaves the stored copy intact when quota or access denies the write', async () => {
    const storage = store(raw)
    storage.setItem.mockImplementationOnce(() => { throw new DOMException('full', 'QuotaExceededError') })
    expect(await writeDraft(storage, raw, latest, () => true)).toBe('quota')
    expect(storage.getItem()).toBe(raw)
    storage.getItem.mockImplementation(() => { throw new DOMException('denied', 'SecurityError') })
    expect(readDraft(storage)).toEqual({ state: 'unavailable' })
    expect(await writeDraft(storage, raw, latest, () => true)).toBe('unavailable')
  })
})
