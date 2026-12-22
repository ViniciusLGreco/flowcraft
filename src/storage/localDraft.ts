import type { JourneyDocument } from '../journey/document'
import { readJourneyJson } from './journeyJson'
import type { FileIssue } from './journeyJson'

export const DRAFT_KEY = 'flowcraft.draft'
export const DRAFT_LOCK = 'flowcraft.draft:write'
export const AUTOSAVE_DELAY = 400

export type DraftRead =
  | { state: 'empty'; raw: null }
  | { state: 'saved'; raw: string; document: JourneyDocument }
  | { state: 'recovery'; raw: string; issue: FileIssue }
  | { state: 'unavailable' }

export type DraftWrite = 'saved' | 'conflict' | 'unavailable' | 'quota' | 'obsolete'
export type DraftStorage = Pick<Storage, 'getItem' | 'setItem'>
export type DraftLock = (work: () => DraftWrite) => Promise<DraftWrite>

export function readDraft(storage: DraftStorage): DraftRead {
  try {
    const raw = storage.getItem(DRAFT_KEY)
    if (raw === null) return { state: 'empty', raw }
    const result = readJourneyJson(raw)
    return result.ok
      ? { state: 'saved', raw, document: result.document }
      : { state: 'recovery', raw, issue: result.issue }
  } catch {
    return { state: 'unavailable' }
  }
}

export async function writeDraft(
  storage: DraftStorage,
  expected: string | null,
  raw: string,
  isCurrent: () => boolean,
  withLock?: DraftLock,
): Promise<DraftWrite> {
  const write = (): DraftWrite => {
    if (!isCurrent()) return 'obsolete'
    try {
      if (storage.getItem(DRAFT_KEY) !== expected) return 'conflict'
      if (raw !== expected) storage.setItem(DRAFT_KEY, raw)
      return 'saved'
    } catch (error) {
      return error instanceof DOMException && error.name === 'QuotaExceededError' ? 'quota' : 'unavailable'
    }
  }

  try {
    return withLock ? await withLock(write) : write()
  } catch {
    return 'unavailable'
  }
}

export const browserStorage: DraftStorage = {
  getItem: (key) => window.localStorage.getItem(key),
  setItem: (key, value) => window.localStorage.setItem(key, value),
}

export const browserDraftLock: DraftLock = (work) =>
  navigator.locks ? navigator.locks.request(DRAFT_LOCK, work) : Promise.resolve(work())
