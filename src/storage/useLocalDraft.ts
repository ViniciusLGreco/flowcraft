import { onMounted, onUnmounted, ref, shallowRef, watch } from 'vue'
import type { JourneyDocument } from '../journey/document'
import { AUTOSAVE_DELAY, DRAFT_KEY, browserDraftLock, browserStorage, readDraft, writeDraft } from './localDraft'
import type { DraftRead, DraftWrite } from './localDraft'
import { writeJourneyJson } from './journeyJson'

type DraftStatus = Exclude<DraftWrite, 'obsolete'> | 'ready' | 'pending' | 'recovery'

export function useLocalDraft(
  initial: DraftRead,
  document: () => JourneyDocument,
  replaceDocument: (journey: JourneyDocument) => boolean,
  blank: () => JourneyDocument,
) {
  const status = ref<DraftStatus>(initial.state === 'empty' ? 'ready' : initial.state)
  const recovery = shallowRef(initial.state === 'recovery' ? initial : null)
  let baseline = initial.state === 'unavailable' ? undefined : initial.raw
  let revision = 0
  let authority = 0
  let timer: ReturnType<typeof setTimeout> | undefined
  let saving = false
  let queued = false
  let restoring = false
  let disposed = false

  function clearTimer() {
    if (timer !== undefined) clearTimeout(timer)
    timer = undefined
  }

  function invalidate() {
    revision++
    queued = false
    clearTimer()
  }

  function pauseForConflict() {
    authority++
    invalidate()
    status.value = 'conflict'
  }

  async function flush() {
    clearTimer()
    if (status.value !== 'pending' || disposed) return
    if (saving) {
      queued = true
      return
    }
    if (baseline === undefined) {
      const stored = readDraft(browserStorage)
      if (stored.state === 'unavailable') {
        status.value = 'unavailable'
        return
      }
      if (stored.state !== 'empty') {
        pauseForConflict()
        return
      }
      baseline = null
    }

    const activeRevision = revision
    const activeAuthority = authority
    const raw = writeJourneyJson(document())
    saving = true
    const result = await writeDraft(browserStorage, baseline, raw,
      () => !disposed && activeRevision === revision && status.value === 'pending', browserDraftLock)
    saving = false
    if (disposed) return

    // Even if newer edits arrived, this write is now the comparison baseline.
    if (activeAuthority === authority) {
      if (result === 'saved') baseline = raw
      if (result === 'conflict') pauseForConflict()
      else if (activeRevision === revision && result !== 'obsolete') {
        status.value = result
        if (result === 'saved') recovery.value = null
      }
    }

    if (queued) {
      queued = false
      void flush()
    }
  }

  watch(document, () => {
    invalidate()
    if (restoring || status.value === 'conflict' || status.value === 'recovery') return
    status.value = 'pending'
    timer = setTimeout(() => void flush(), AUTOSAVE_DELAY)
  }, { flush: 'sync' })

  function retry() {
    if (status.value !== 'quota' && status.value !== 'unavailable') return
    status.value = 'pending'
    void flush()
  }

  function reopen() {
    if (status.value !== 'conflict') return false
    const stored = readDraft(browserStorage)
    if (stored.state === 'unavailable') return false
    authority++
    if (stored.state === 'recovery') {
      invalidate()
      baseline = stored.raw
      recovery.value = stored
      status.value = 'recovery'
      return true
    }

    restoring = true
    const changed = replaceDocument(stored.state === 'saved' ? stored.document : blank())
    restoring = false
    if (!changed) return false
    baseline = stored.raw
    recovery.value = null
    status.value = stored.state === 'empty' ? 'ready' : 'saved'
    return true
  }

  function replaceRecovery() {
    if (status.value !== 'recovery') return
    status.value = 'pending'
    void flush()
  }

  function onStorage(event: StorageEvent) {
    if (event.key !== DRAFT_KEY && event.key !== null) return
    try {
      // A storage event can arrive after another write, so compare the latest value.
      if (browserStorage.getItem(DRAFT_KEY) !== baseline) pauseForConflict()
    } catch {
      if (status.value !== 'conflict' && status.value !== 'recovery') status.value = 'unavailable'
    }
  }

  function onVisibility() {
    if (window.document.visibilityState === 'hidden') void flush()
  }

  onMounted(() => {
    window.addEventListener('storage', onStorage)
    window.addEventListener('pagehide', flush)
    window.document.addEventListener('visibilitychange', onVisibility)
  })
  onUnmounted(() => {
    disposed = true
    invalidate()
    window.removeEventListener('storage', onStorage)
    window.removeEventListener('pagehide', flush)
    window.document.removeEventListener('visibilitychange', onVisibility)
  })

  return { status, recovery, retry, reopen, replaceRecovery }
}
