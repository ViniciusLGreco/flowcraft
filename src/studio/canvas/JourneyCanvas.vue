<script setup lang="ts">
import { computed, shallowRef, nextTick, watch } from 'vue'
import { VueFlow, ConnectionLineType } from '@xyflow/vue'
import type { Connection, CoordinateExtent, NodeChangeset, EdgeChangeset, VueFlowInstance } from '@xyflow/vue'
import type { JourneyDocument, Point } from '../../journey/document'
import { LIMITS } from '../../journey/document'
import type { Selection, SimulationPath } from '../useStudio'
import { t } from '../../i18n/locale'
import { project } from './projection'
import type { AtlasNode as MapNode, AtlasEdge as MapEdge } from './projection'
import AtlasNode from './AtlasNode.vue'
import AtlasEdge from './AtlasEdge.vue'

const props = defineProps<{ journey: JourneyDocument; selection: Selection | null; path?: SimulationPath; dark: boolean }>()
const emit = defineEmits<{
  select: [Selection | null]
  move: [id: string, position: Point]
  connect: [source: string, target: string]
  remove: [Selection]
  zoom: [number]
}>()

const instance = shallowRef<VueFlowInstance<MapNode, MapEdge> | null>(null)
const dragging = shallowRef<ReadonlyMap<string, Point>>(new Map())
const projection = computed(() => project(props.journey, props.selection, dragging.value, props.path))
watch(() => !!props.path, (locked) => { if (locked) dragging.value = new Map() })
const extent: CoordinateExtent = [[-LIMITS.position, -LIMITS.position], [LIMITS.position + 168, LIMITS.position + 74]]
const settings = { padding: { top: '13%', bottom: '6%', x: '6%' }, maxZoom: 1.08 } as const
let pendingTarget: Selection | undefined
const animationDuration = () => matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 180

const aria = computed(() => ({
  'node.a11yDescription.default': t('a11yNode'),
  'node.a11yDescription.keyboardDisabled': t('a11yNode'),
  'node.a11yDescription.ariaLiveMessage': ({ x, y }: { x: number; y: number }) => t('nodeMoved') + ' ' + x + ', ' + y,
  'edge.a11yDescription.default': t('a11yEdge'),
  'handle.ariaLabel': t('a11yPort'),
}))

function handleNodeChanges(changes: NodeChangeset<MapNode>) {
  if (props.path) return
  const selected = changes.getByType('select').find((entry) => entry.selected)
  if (selected) emit('select', { kind: 'node', id: selected.id })

  const positions = changes.getByType('position')
  if (!positions.length) return
  const next = new Map(dragging.value)
  for (const change of positions) {
    if (!change.position) continue
    if (change.dragging) next.set(change.id, change.position)
    else {
      next.delete(change.id)
      emit('move', change.id, change.position)
    }
  }
  dragging.value = next
}

function handleEdgeChanges(changes: EdgeChangeset<MapEdge>) {
  if (props.path) return
  const selected = changes.getByType('select').find((entry) => entry.selected)
  if (selected) emit('select', { kind: 'edge', id: selected.id })
}

function connect({ source, target }: Connection) {
  if (!props.path && source && target) emit('connect', source, target)
}

function keyboard(event: KeyboardEvent) {
  if (props.path) return
  if (!(event.target instanceof HTMLElement || event.target instanceof SVGElement)) return
  const item = event.target.closest<HTMLElement>('.vue-flow__node, .vue-flow__edge')
  if (!item?.dataset.id) return
  if (event.key === 'Escape') {
    emit('select', null)
  } else if (event.key === 'Delete' || event.key === 'Backspace') {
    event.preventDefault()
    emit('remove', { kind: item.classList.contains('vue-flow__node') ? 'node' : 'edge', id: item.dataset.id })
  }
}

function fit() {
  return instance.value?.fitView({ ...settings, duration: animationDuration() })
}
function zoomIn() { return instance.value?.zoomIn({ duration: animationDuration() }) }
function zoomOut() { return instance.value?.zoomOut({ duration: animationDuration() }) }
function locate(id: string) {
  const node = props.journey.nodes.find((entry) => entry.id === id)
  if (!node) return
  pendingTarget = { kind: 'node', id }
  if (!instance.value?.viewportInitialized.value) return
  pendingTarget = undefined
  void instance.value.setCenter(node.position.x + 84, node.position.y + 37,
    { zoom: Math.max(.75, instance.value.getViewport().zoom), duration: animationDuration() })
}
function locateEdge(id: string) {
  const edge = props.journey.edges.find((item) => item.id === id)
  if (!edge) return
  pendingTarget = { kind: 'edge', id }
  if (!instance.value?.viewportInitialized.value) return
  pendingTarget = undefined
  const nodes = props.journey.nodes.filter((node) => node.id === edge.source || node.id === edge.target)
  if (nodes.length) void instance.value.fitView({ ...settings, nodes, duration: animationDuration() })
}

async function onInit(value: VueFlowInstance<MapNode, MapEdge>) {
  instance.value = value
  await nextTick()
  if (pendingTarget?.kind === 'node') locate(pendingTarget.id)
  else if (pendingTarget?.kind === 'edge') locateEdge(pendingTarget.id)
}
defineExpose({ fit, zoomIn, zoomOut, locate, locateEdge })
</script>

<template>
  <div class="mapviewport" :data-readonly="!!path" @keydown.capture="keyboard">
    <VueFlow :nodes="projection.nodes" :edges="projection.edges" :nodes-draggable="!path" :nodes-connectable="!path"
      :elements-selectable="!path" :nodes-focusable="!path" :edges-focusable="!path"
      :force-color-mode="dark ? 'dark' : 'light'" :fit-view="true" :fit-view-options="settings"
      :node-extent="extent" :min-zoom=".15" :max-zoom="2"
      :delete-key-code="null" :multi-selection-key-code="null" :selection-key-code="null"
      :select-nodes-on-drag="false" :edges-reconnectable="false" :elevate-edges-on-select="false" :connection-line-type="ConnectionLineType.SmoothStep"
      :aria-label-config="aria"
      @init="onInit" @nodes-change="handleNodeChanges" @edges-change="handleEdgeChanges"
      @node-click="({ node }) => emit('select', { kind: 'node', id: node.id })"
      @edge-click="({ edge }) => emit('select', { kind: 'edge', id: edge.id })"
      @pane-click="emit('select', null)" @connect="connect" @viewport-change="emit('zoom', $event.zoom)">
      <template #node-atlas="node"><AtlasNode v-bind="node" /></template>
      <template #edge-atlas="edge"><AtlasEdge v-bind="edge" /></template>
    </VueFlow>
  </div>
</template>
