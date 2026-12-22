<script setup lang="ts">
import { computed } from 'vue'
import { BaseEdge, EdgeLabelRenderer, getSmoothStepPath } from '@xyflow/vue'
import type { EdgeProps } from '@xyflow/vue'
import type { AtlasEdge } from './projection'

const props = defineProps<EdgeProps<AtlasEdge>>()
const route = computed(() => {
  const { sourceX: sx, sourceY: sy, targetX: tx, targetY: ty } = props
  const lane = props.data?.lane ?? 0
  const shift = lane * 14
  if (props.data?.returnRoute) {
    const right = Math.max(sx, tx) + 23 + shift
    const top = ty - 38 - shift
    return {
      path: ['M', sx, sy, 'H', right - 8, 'Q', right, sy, right, sy - 8,
        'V', top + 8, 'Q', right, top, right - 8, top, 'H', tx + 8,
        'Q', tx, top, tx, top + 8, 'V', ty].join(' '),
      x: (tx + right) / 2, y: top,
    }
  }

  const nearlyVertical = Math.abs(sx - tx) < 35 && ty > sy
  const [path, labelX, labelY] = getSmoothStepPath({
    sourceX: sx, sourceY: sy, targetX: tx, targetY: ty,
    sourcePosition: props.sourcePosition, targetPosition: props.targetPosition,
    borderRadius: 9, offset: 16 + shift, stepPosition: lane === 0 ? .5 : .25 + (lane % 4) * .12,
  })
  return { path, x: labelX + (nearlyVertical ? 27 : 0), y: labelY + shift }
})
</script>

<template>
  <BaseEdge :id="id" :path="route.path" :marker-end="markerEnd" :interaction-width="20"
    :class="{ 'return-edge': data?.returnRoute, 'selected-edge': selected }" :data-route="data?.route" />
  <path v-if="data?.route === 'latest'" :key="data.traceStep" class="edge-trace"
    :d="route.path" pathLength="1" aria-hidden="true" />
  <EdgeLabelRenderer v-if="label">
    <span class="edge-caption" :data-selected="selected" :data-route="data?.route"
      :style="{ transform: 'translate(-50%, -50%) translate(' + route.x + 'px, ' + route.y + 'px)' }">
      {{ label }}
    </span>
  </EdgeLabelRenderer>
</template>
