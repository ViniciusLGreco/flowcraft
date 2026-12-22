<script setup lang="ts">
import { computed } from 'vue'
import type { JourneyDocument } from '../journey/document'
import type { Diagnostic, DiagnosticTarget } from '../journey/validation'
import { t } from '../i18n/locale'
import StudioIcon from './StudioIcon.vue'

const props = defineProps<{
  journey: JourneyDocument
  diagnostics: Diagnostic[]
  selected: DiagnosticTarget | null
}>()
defineEmits<{ locate: [target: DiagnosticTarget]; edit: [target: DiagnosticTarget] }>()
const countErrors = computed(() => props.diagnostics.filter((issue) => issue.severity === 'error').length)
const countWarnings = computed(() => props.diagnostics.length - countErrors.value)

function subject(target?: DiagnosticTarget) {
  if (!target) return ''
  if (target.kind === 'node') return props.journey.nodes.find((node) => node.id === target.id)?.title ?? ''
  const edge = props.journey.edges.find((item) => item.id === target.id)
  if (!edge) return ''
  return edge.label || props.journey.nodes.find((node) => node.id === edge.source)?.title || t('connection')
}
</script>

<template>
  <div class="panel-inner inspector-inner" id="inspector-panel" role="tabpanel" aria-labelledby="inspector-heading" tabindex="0">
    <div class="inspector-summary" aria-live="polite">
      <div><strong>{{ countErrors }}</strong> {{ t(countErrors === 1 ? 'errorCountSingle' : 'blockingErrors') }}</div>
      <div><strong>{{ countWarnings }}</strong> {{ t(countWarnings === 1 ? 'warning' : 'warnings') }}</div>
    </div>
    <p class="note inspection-state" :data-blocked="!!countErrors">
      <StudioIcon :name="countErrors ? 'error' : 'check'" /> {{ t(countErrors ? 'inspectionBlocked' : 'inspectionReady') }}
    </p>
    <p v-if="!diagnostics.length" class="note">{{ t('inspectionClear') }}</p>
    <p v-if="!journey.nodes.length" class="note">{{ t('inspectorEmpty') }}</p>
    <ul v-if="diagnostics.length" class="diagnostic-list">
      <li v-for="(issue, index) in diagnostics" :key="issue.code + ':' + (issue.target?.id ?? index)"
        class="diagnostic-card" :data-severity="issue.severity"
        :data-current="!!issue.target && selected?.kind === issue.target.kind && selected.id === issue.target.id">
        <p class="diagnostic-level">
          <StudioIcon :name="issue.severity === 'error' ? 'error' : 'warn'" />
          {{ t(issue.severity === 'error' ? 'blockingError' : 'warning') }}
        </p>
        <p v-if="subject(issue.target)" class="diagnostic-subject">{{ subject(issue.target) }}</p>
        <p class="diagnostic-copy">{{ t(issue.code) }}</p>
        <div v-if="issue.target" class="diagnostic-actions">
          <button type="button" class="button ghost diagnostic-locate"
            :aria-label="t('locate') + ' · ' + subject(issue.target)" @click="$emit('locate', issue.target)">
            <StudioIcon name="locate" /> {{ t('locate') }}
          </button>
          <button type="button" class="button diagnostic-edit"
            :aria-label="t('editProperties') + ' · ' + subject(issue.target)" @click="$emit('edit', issue.target)">
            <StudioIcon name="sliders" /> {{ t('editShort') }}
          </button>
        </div>
      </li>
    </ul>
  </div>
</template>
