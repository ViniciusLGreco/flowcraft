<script setup lang="ts">
import { computed, nextTick, ref, shallowRef, useTemplateRef } from 'vue'
import type { JourneyDocument } from '../journey/document'
import type { MessageKey } from '../i18n/messages'
import { t } from '../i18n/locale'
import type { useLocalDraft } from '../storage/useLocalDraft'
import { readJourneyFile, writeJourneyJson } from '../storage/journeyJson'
import type { FileIssue } from '../storage/journeyJson'
import { downloadJson } from '../storage/download'
import StudioIcon from './StudioIcon.vue'

const props = defineProps<{
  journey: JourneyDocument
  draft: ReturnType<typeof useLocalDraft>
  locked: boolean
  localeNotSaved: boolean
  replace: (journey: JourneyDocument) => boolean
}>()
const { status, recovery } = props.draft
const statusMessage = {
  ready: 'draftReady', pending: 'draftPending', saved: 'draftSaved', quota: 'draftQuota',
  unavailable: 'draftUnavailable', conflict: 'draftConflict', recovery: 'draftRecovery',
} satisfies Record<typeof status.value, MessageKey>
const input = useTemplateRef<HTMLInputElement>('input')
const dialog = useTemplateRef<HTMLDialogElement>('draft-dialog')
const importButton = useTemplateRef<HTMLButtonElement>('import-button')
const fileIssue = shallowRef<FileIssue | null>(null)
const reading = ref(false)
const imported = ref(false)
const action = ref<'import' | 'reopen' | 'recover' | null>(null)
const staleConfirmation = ref(false)
const reopenFailed = ref(false)
const currentImport = shallowRef<{ candidate: JourneyDocument; expected: JourneyDocument } | null>(null)
let readToken = 0
let opener: HTMLElement | null = null
const failed = computed(() => status.value === 'quota' || status.value === 'unavailable')
const title = computed(() => action.value === 'import' ? 'confirmImport' : action.value === 'reopen' ? 'reopenConfirm' : 'recoveryConfirm')
const detail = computed(() => action.value === 'import' ? 'confirmImportBody' : action.value === 'reopen' ? 'reopenBody' : 'recoveryConfirmBody')

function exportCurrent() {
  downloadJson(writeJourneyJson(props.journey), 'flowcraft-' + props.journey.id + '.json')
}

async function openConfirmation(next: NonNullable<typeof action.value>) {
  if (props.locked || dialog.value?.open) return
  opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
  staleConfirmation.value = false
  reopenFailed.value = false
  action.value = next
  await nextTick()
  if (!props.locked) dialog.value?.showModal()
}

async function readFile(event: Event) {
  const field = event.target as HTMLInputElement
  const file = field.files?.[0]
  field.value = ''
  if (!file || props.locked) return
  const token = ++readToken
  reading.value = true
  fileIssue.value = null
  imported.value = false
  currentImport.value = null
  const result = await readJourneyFile(file)
  if (token !== readToken) return
  reading.value = false
  if (props.locked) return
  if (!result.ok) {
    fileIssue.value = result.issue
    return
  }
  currentImport.value = { candidate: result.document, expected: props.journey }
  await openConfirmation('import')
}

function confirm() {
  if (props.locked) return
  if (action.value === 'import' && currentImport.value) {
    if (currentImport.value.expected !== props.journey) {
      currentImport.value = { ...currentImport.value, expected: props.journey }
      staleConfirmation.value = true
      return
    }
    if (!props.replace(currentImport.value.candidate)) return
    imported.value = true
  } else if (action.value === 'reopen') {
    if (!props.draft.reopen()) {
      reopenFailed.value = true
      return
    }
    imported.value = false
  } else if (action.value === 'recover') {
    props.draft.replaceRecovery()
  }
  dialog.value?.close()
}

function onClose() {
  currentImport.value = null
  action.value = null
  if (opener?.isConnected && !opener.matches(':disabled')) opener.focus()
  else importButton.value?.focus()
  opener = null
}
</script>

<template>
  <section class="document-tools" :aria-label="t('fileActions')">
    <div class="file-bar">
      <slot />
      <p class="draft-status" :data-state="status" role="status">
        <StudioIcon :key="status" :name="status === 'saved' ? 'check' : failed || status === 'conflict' || status === 'recovery' ? 'warn' : 'route'" />
        <span>{{ t(statusMessage[status]) }}</span>
      </p>
      <div class="file-actions">
        <input ref="input" type="file" accept=".json,application/json" hidden @change="readFile">
        <button ref="import-button" type="button" class="button ghost" :aria-label="t('importJson')" :disabled="locked" @click="input?.click()">
          <StudioIcon name="upload" /><span class="file-action-full">{{ t('importJson') }}</span><span class="file-action-short">{{ t('importShort') }}</span>
        </button>
        <button type="button" class="button ghost" :aria-label="t('exportJson')" @click="exportCurrent">
          <StudioIcon name="download" /><span class="file-action-full">{{ t('exportJson') }}</span><span class="file-action-short">{{ t('exportShort') }}</span>
        </button>
      </div>
    </div>

    <p v-if="reading || imported" class="file-message" role="status">{{ t(reading ? 'fileReading' : 'importComplete') }}</p>
    <div v-if="fileIssue" class="file-notice" role="alert">
      <StudioIcon name="error" />
      <div><strong>{{ t(fileIssue.code) }}</strong>
        <p>{{ t('fileRejected') }} <span v-if="fileIssue.path">{{ t('fileLocation') }} <code>{{ fileIssue.path }}</code></span></p>
      </div>
    </div>
    <div v-if="failed || status === 'conflict' || status === 'recovery'" class="file-notice" :data-recovery="!!recovery">
      <StudioIcon name="warn" />
      <div class="file-notice-content">
        <strong>{{ t('draftRecoveryHeading') }}</strong>
        <p>{{ t(status === 'conflict' ? 'draftConflictBody' : status === 'recovery' ? 'draftRecoveryBody' : 'draftFailureBody') }}</p>
        <p v-if="status === 'recovery' && recovery" class="note">{{ t(recovery.issue.code) }}</p>
      </div>
      <div class="file-actions">
        <button v-if="recovery" type="button" class="button" @click="downloadJson(recovery.raw, 'flowcraft-original.json')">
          {{ t('downloadOriginal') }}
        </button>
        <button v-if="status === 'recovery'" type="button" class="button" :disabled="locked" @click="openConfirmation('recover')">
          {{ t('keepOpenDraft') }}
        </button>
        <button v-else-if="status === 'conflict'" type="button" class="button" :disabled="locked" @click="openConfirmation('reopen')">
          {{ t('reopenSaved') }}
        </button>
        <button v-else type="button" class="button" @click="draft.retry()">{{ t('retrySave') }}</button>
      </div>
    </div>
    <p v-if="localeNotSaved" class="file-message" role="status">{{ t('localeNotSaved') }}</p>
  </section>

  <dialog ref="draft-dialog" class="delete-dialog" aria-labelledby="draft-dialog-title" @close="onClose">
    <h2 id="draft-dialog-title">{{ t(title) }}</h2>
    <p v-if="currentImport" class="import-title"><strong>{{ currentImport.candidate.title }}</strong></p>
    <p>{{ t(detail) }}</p>
    <p v-if="staleConfirmation || reopenFailed" class="edit-error" role="alert">{{ t(staleConfirmation ? 'staleImport' : 'reopenFailed') }}</p>
    <div class="dialog-actions">
      <button type="button" class="button" @click="action === 'recover' && recovery
        ? downloadJson(recovery.raw, 'flowcraft-original.json') : exportCurrent()">
        {{ t(action === 'recover' ? 'downloadOriginal' : 'exportJson') }}
      </button>
      <button type="button" class="button" autofocus @click="dialog?.close()">{{ t('cancel') }}</button>
      <button type="button" class="button primary" @click="confirm">{{ t(action === 'reopen' ? 'reopenSaved' : 'replaceDraft') }}</button>
    </div>
  </dialog>
</template>
