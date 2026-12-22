<script setup lang="ts">
import { computed, nextTick, useTemplateRef, watch } from 'vue'
import {
  SIMULATION_STEP_LIMIT, currentChoices, currentVisit, stepCount,
} from '../journey/simulation'
import type { OpenSimulation, SimulationIssue } from '../journey/simulation'
import { t } from '../i18n/locale'
import StudioIcon from './StudioIcon.vue'

const props = defineProps<{ session: OpenSimulation; issue: SimulationIssue | null }>()
defineEmits<{ advance: [edgeId: string]; restart: []; end: []; locate: [id: string] }>()
const heading = useTemplateRef<HTMLHeadingElement>('heading')
const history = useTemplateRef<HTMLOListElement>('history')
const visit = computed(() => currentVisit(props.session))
const node = computed(() => props.session.plan.nodes.get(visit.value.nodeId))
const choices = computed(() => currentChoices(props.session))
const steps = computed(() => stepCount(props.session))
const completed = computed(() => props.session.status === 'completed')
const limitReached = computed(() => !completed.value && steps.value >= SIMULATION_STEP_LIMIT)
const problem = computed(() => limitReached.value ? 'simulationStepLimit' : props.issue?.code)

watch(() => props.session.trail, async () => {
  await nextTick()
  heading.value?.focus({ preventScroll: true })
  if (history.value) history.value.scrollTop = history.value.scrollHeight
}, { immediate: true, flush: 'post' })
</script>

<template>
  <aside class="panel simulation-panel" aria-labelledby="simulation-heading">
    <header class="panel-header">
      <StudioIcon name="play" />
      <h2 id="simulation-heading">{{ t('journeySimulation') }}</h2>
      <button type="button" class="sim-close" :aria-label="t('closeRun')" :title="t('closeRun')" @click="$emit('end')">
        <StudioIcon name="close" />
      </button>
    </header>

    <div class="panel-inner">
      <p class="sim-lock"><StudioIcon name="sliders" />{{ t('editPaused') }}</p>
      <div class="sim-current" :key="steps" :data-completed="completed">
        <div class="sim-current-meta">
          <p class="kicker">{{ t(completed ? 'outcome' : 'currentStep') }}</p>
          <span class="sim-node-symbol"><StudioIcon :name="completed ? 'check' : (node?.type ?? 'route')" /></span>
        </div>
        <h3 ref="heading" tabindex="-1">{{ node?.title }}</h3>
        <p v-if="node?.description" class="sim-description">{{ node.description }}</p>
      </div>

      <p v-if="completed" class="sim-completed" role="status">
        <StudioIcon name="check" /> {{ t('completedRun') }}
      </p>
      <p v-if="problem" class="edit-error sim-alert" role="alert">
        <StudioIcon name="error" /> {{ t(problem) }}
      </p>

      <div v-if="choices.length" class="sim-choices" :key="steps">
        <button v-for="choice in choices" :key="choice.id" type="button"
          class="button sim-option" :class="{ primary: choices.length === 1 }" @click="$emit('advance', choice.id)">
          <span>
            <strong>{{ choice.label?.trim() ? choice.label : t('nextStep') }}</strong>
            <small>{{ session.plan.nodes.get(choice.target)?.title }}</small>
          </span>
          <StudioIcon name="next" />
        </button>
      </div>

      <section class="panel-section" aria-labelledby="session-trail-heading">
        <div class="section-heading">
          <h4 id="session-trail-heading">{{ t('sessionTrail') }}</h4>
          <span>{{ steps }}/{{ SIMULATION_STEP_LIMIT }} {{ t('simulationSteps') }}</span>
        </div>
        <ol ref="history" class="sim-trail" tabindex="0" :aria-label="t('sessionTrail')">
          <li v-for="(entry, index) in session.trail" :key="index" :aria-current="index === steps ? 'step' : undefined"
            :data-node-id="entry.nodeId" :data-edge-id="'via' in entry ? entry.via.edgeId : undefined">
            <span class="trail-number" aria-hidden="true">{{ index + 1 }}</span>
            <span>
              <strong>{{ session.plan.nodes.get(entry.nodeId)?.title }}</strong>
              <small v-if="'via' in entry">{{ entry.via.label || t('nextStep') }}</small>
            </span>
          </li>
        </ol>
      </section>

      <div class="panel-actions sim-actions">
        <button type="button" class="button" @click="$emit('restart')"><StudioIcon name="restart" /> {{ t('restartRun') }}</button>
        <button type="button" class="button ghost" @click="$emit('end')">{{ t('endRun') }}</button>
        <button type="button" class="button ghost" @click="$emit('locate', visit.nodeId)"><StudioIcon name="locate" /> {{ t('locate') }}</button>
      </div>
    </div>
  </aside>
</template>
