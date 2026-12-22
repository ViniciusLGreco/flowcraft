<script setup lang="ts">
import { Handle, Position } from '@xyflow/vue'
import type { NodeProps } from '@xyflow/vue'
import type { AtlasNode } from './projection'
import StudioIcon from '../StudioIcon.vue'
import { t } from '../../i18n/locale'

const props = defineProps<NodeProps<AtlasNode>>()
const handles = [
  { id: 'in-left', type: 'target', position: Position.Left },
  { id: 'in-top', type: 'target', position: Position.Top },
  { id: 'in-right', type: 'target', position: Position.Right },
  { id: 'out-right', type: 'source', position: Position.Right },
  { id: 'out-left', type: 'source', position: Position.Left },
  { id: 'out-bottom', type: 'source', position: Position.Bottom },
  { id: 'out-bottom-alt', type: 'source', position: Position.Bottom },
] as const

function visible(id: string) {
  const data = props.data
  if (!data) return false
  return data.ports.includes(id) || (id === 'in-left' && data.kind !== 'start' && !data.isolated) ||
    (id === 'out-right' && data.kind !== 'end' && data.kind !== 'decision' && !data.isolated) ||
    (id === 'out-bottom' && data.kind === 'decision')
}
</script>

<template>
  <div v-if="data" class="graph-node" :data-type="data.kind" :data-isolated="data.isolated"
    :data-route="data.route" :data-selected="selected" :data-dragging="dragging" :data-testid="'graph-node-' + id">
    <span class="node-icon" :data-type="data.kind"><StudioIcon :name="data.kind" /></span>
    <span class="node-copy"><small>{{ t(data.kind) }}</small><strong>{{ data.title }}</strong></span>
    <span v-if="data.route" class="route-marker" aria-hidden="true">
      <StudioIcon :name="data.route === 'current' ? 'locate' : 'check'" />
    </span>
    <Handle v-for="port in handles" :id="port.id" :key="port.id" :type="port.type" :position="port.position"
      :class="['port', port.id, { 'port-inactive': !visible(port.id) }]" />
  </div>
</template>
