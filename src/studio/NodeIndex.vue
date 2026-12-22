<script setup lang="ts">
import { t } from '../i18n/locale'
import type { JourneyNode } from '../journey/document'
import StudioIcon from './StudioIcon.vue'
import type { SimulationPath } from './useStudio'

defineProps<{ nodes: JourneyNode[]; selected?: string; path?: SimulationPath; surface: 'index' | 'list' }>()
defineEmits<{ select: [id: string] }>()
</script>

<template>
  <p v-if="!nodes.length" class="note">{{ t('emptyMap') }}</p>
  <ul v-else class="node-list">
    <li v-for="node in nodes" :key="node.id">
      <component :is="path ? 'div' : 'button'" :type="path ? undefined : 'button'" class="node-row"
        :aria-pressed="path ? undefined : selected === node.id" :aria-current="path?.currentId === node.id ? 'step' : undefined"
        :data-visited="path?.visitedNodes.has(node.id)" :data-readonly="!!path"
        :data-testid="surface + '-node-' + node.id" @click="!path && $emit('select', node.id)">
        <span class="node-icon" :data-type="node.type"><StudioIcon :name="node.type" /></span>
        <span><strong>{{ node.title }}</strong><small>{{ t(node.type) }}</small></span>
        <StudioIcon v-if="!path || path.visitedNodes.has(node.id)" :name="path ? 'check' : 'chevron'" />
      </component>
    </li>
  </ul>
</template>
