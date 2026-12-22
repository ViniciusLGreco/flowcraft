<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { EditError } from '../journey/editing'
import type { JourneyDocument, JourneyEdge, JourneyNode } from '../journey/document'
import { t } from '../i18n/locale'
import StudioIcon from './StudioIcon.vue'

const props = defineProps<{ journey: JourneyDocument; node?: JourneyNode; edge?: JourneyEdge; error: EditError | null }>()
const emit = defineEmits<{
  editNode: [title: string, description: string]
  editEdge: [label: string]
  connect: [target: string, label: string]
  edgeSelected: [id: string]
  move: [x: number, y: number]
  remove: []
  locate: [id: string]
  nodeSelected: [id: string]
}>()
const title = ref('')
const description = ref('')
const label = ref('')
const target = ref('')
const newLabel = ref('')
const directions = [
  { name: 'west', x: -24, y: 0 },
  { name: 'north', x: 0, y: -24 },
  { name: 'south', x: 0, y: 24 },
  { name: 'east', x: 24, y: 0 },
] as const

watch(() => props.node?.id, () => {
  title.value = props.node?.title ?? ''
  description.value = props.node?.description ?? ''
  target.value = ''
  newLabel.value = ''
}, { immediate: true })
watch(() => props.edge?.id, () => { label.value = props.edge?.label ?? '' }, { immediate: true })

const outgoing = computed(() => props.journey.edges.filter((edge) => edge.source === props.node?.id))
const incoming = computed(() => props.journey.edges.filter((edge) => edge.target === props.node?.id && edge.source !== edge.target))
const nodeName = (id: string) => props.journey.nodes.find((node) => node.id === id)?.title ?? ''
</script>

<template>
  <div class="panel-inner" id="properties-panel" role="tabpanel" aria-labelledby="properties-heading" tabindex="0">
      <p v-if="error" id="edit-error" class="edit-error" role="alert"><StudioIcon name="error" /> {{ t(error) }}</p>

      <template v-if="node">
        <div class="panel-title" :key="node.id">
          <span class="node-icon" :data-type="node.type"><StudioIcon :name="node.type" /></span>
          <div><h3>{{ t(node.type) }}</h3><p>{{ t('selectedNode') }}</p></div>
        </div>

        <div class="field">
          <label for="node-title">{{ t('title') }}</label>
          <input id="node-title" v-model="title" type="text" :aria-invalid="error === 'invalidTitle'"
            :aria-describedby="error === 'invalidTitle' ? 'edit-error' : undefined"
            @input="emit('editNode', ($event.target as HTMLInputElement).value, description)">
        </div>
        <div class="field">
          <label for="node-description">{{ t('description') }} <span class="mute">· {{ t('optional') }}</span></label>
          <textarea id="node-description" v-model="description" rows="3" :aria-invalid="error === 'invalidDescription'"
            :aria-describedby="error === 'invalidDescription' ? 'edit-error' : undefined"
            @input="emit('editNode', title, ($event.target as HTMLTextAreaElement).value)" />
        </div>

        <section class="panel-section">
          <div class="section-heading"><h4>{{ t('outgoing') }}</h4><span>{{ outgoing.length }}</span></div>
          <p v-if="!outgoing.length" class="note">{{ t('noOutgoing') }}</p>
          <ul v-else class="connection-list">
            <li v-for="item in outgoing" :key="item.id">
              <button type="button" class="connection-button" @click="emit('edgeSelected', item.id)">
                <span><strong>{{ item.label || t('connection') }}</strong><small>{{ nodeName(item.target) }}</small></span>
                <StudioIcon name="next" />
              </button>
            </li>
          </ul>
          <details class="panel-disclosure" :key="node.id + '-link'">
            <summary><StudioIcon name="link" /> {{ t('connectNode') }}</summary>
            <form class="disclosure-content" @submit.prevent="emit('connect', target, newLabel)">
              <div class="field">
                <label for="target">{{ t('to') }}</label>
                <select id="target" v-model="target" required>
                  <option value="" disabled>{{ t('selectDestination') }}</option>
                  <option v-for="candidate in journey.nodes" :key="candidate.id" :value="candidate.id">{{ candidate.title }} · {{ t(candidate.type) }}</option>
                </select>
              </div>
              <div class="field">
                <label for="new-label">{{ t('label') }} <span class="mute">· {{ t('optional') }}</span></label>
                <input id="new-label" v-model="newLabel" type="text" :aria-invalid="error === 'invalidLabel'"
                  :aria-describedby="error === 'invalidLabel' ? 'edit-error' : undefined">
              </div>
              <button class="button" type="submit" :disabled="!target"><StudioIcon name="link" /> {{ t('connect') }}</button>
            </form>
          </details>
        </section>

        <details v-if="incoming.length" class="panel-disclosure" :key="node.id + '-incoming'">
          <summary><StudioIcon name="link" /> {{ t('incoming') }} <span class="summary-count">{{ incoming.length }}</span></summary>
          <ul class="connection-list disclosure-content">
            <li v-for="item in incoming" :key="item.id">
              <button type="button" class="connection-button" @click="emit('edgeSelected', item.id)">
                <span><strong>{{ item.label || t('connection') }}</strong><small>{{ nodeName(item.source) }}</small></span>
                <StudioIcon name="next" />
              </button>
            </li>
          </ul>
        </details>

        <details class="panel-disclosure" :key="node.id + '-move'">
          <summary><StudioIcon name="fit" /> {{ t('position') }}</summary>
          <div class="disclosure-content">
            <div class="move-buttons" role="group" :aria-label="t('position')">
              <button v-for="dir in directions" :key="dir.name" type="button" class="button"
                :aria-label="t(dir.name)" :title="t(dir.name)" @click="emit('move', dir.x, dir.y)">
                <StudioIcon :name="dir.name" />
              </button>
            </div>
            <p class="coordinates"><span aria-hidden="true">X </span>{{ Math.round(node.position.x) }} · <span aria-hidden="true">Y </span>{{ Math.round(node.position.y) }}</p>
          </div>
        </details>

        <div class="panel-actions">
          <button type="button" class="button ghost" @click="emit('locate', node.id)"><StudioIcon name="locate" /> {{ t('locate') }}</button>
          <button type="button" class="button danger ghost" @click="emit('remove')"><StudioIcon name="trash" /> {{ t('removeNode') }}</button>
        </div>
      </template>

      <template v-else-if="edge">
        <div class="panel-title" :key="edge.id">
          <span class="node-icon"><StudioIcon name="link" /></span>
          <div><h3>{{ t('connection') }}</h3><p>{{ t('selectedEdge') }}</p></div>
        </div>
        <div class="field">
          <label for="edge-label">{{ t('label') }} <span class="mute">· {{ t('optional') }}</span></label>
          <input id="edge-label" v-model="label" type="text" :aria-invalid="error === 'invalidLabel'"
            :aria-describedby="error === 'invalidLabel' ? 'edit-error' : undefined"
            @input="emit('editEdge', ($event.target as HTMLInputElement).value)">
        </div>
        <ul class="connection-list panel-section">
          <li v-for="item in [{ name: 'from', id: edge.source }, { name: 'to', id: edge.target }] as const" :key="item.name">
            <button type="button" class="connection-button" @click="emit('nodeSelected', item.id)">
              <span><strong>{{ t(item.name) }}</strong><small>{{ nodeName(item.id) }}</small></span>
              <StudioIcon name="next" />
            </button>
          </li>
        </ul>
        <div class="panel-actions">
          <button type="button" class="button danger ghost" @click="emit('remove')"><StudioIcon name="trash" /> {{ t('removeEdge') }}</button>
        </div>
      </template>

      <div v-else class="properties-empty">
        <span class="node-icon"><StudioIcon name="sliders" /></span>
        <h3>{{ t('emptySelectionTitle') }}</h3>
        <p class="note">{{ t('emptySelection') }}</p>
      </div>
  </div>
</template>
