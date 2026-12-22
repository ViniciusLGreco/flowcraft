<script setup lang="ts">
import { nextTick, ref, useTemplateRef, watchEffect } from 'vue'
import { useLocale } from './i18n/locale'
import { NODE_TYPES } from './journey/document'
import type { NodeType, Point } from './journey/document'
import { createAppointmentExample } from './examples/appointment'
import { useStudio } from './studio/useStudio'
import type { Selection } from './studio/useStudio'
import StudioIcon from './studio/StudioIcon.vue'
import NodeIndex from './studio/NodeIndex.vue'
import PropertiesPanel from './studio/PropertiesPanel.vue'
import JourneyCanvas from './studio/canvas/JourneyCanvas.vue'
import SimulationPanel from './studio/SimulationPanel.vue'
import FlowInspector from './studio/FlowInspector.vue'
import DraftControls from './studio/DraftControls.vue'
import { browserStorage, readDraft } from './storage/localDraft'
import { useLocalDraft } from './storage/useLocalDraft'
import type { JourneyDocument } from './journey/document'
import type { DiagnosticTarget } from './journey/validation'

const { locale, toggleLocale, localeNotSaved, t } = useLocale()
const initial = readDraft(browserStorage)
const { journey, inspection, selection, node, edge, error, status, session, path, simulationIssue, select, commit, addNode, addEdge, remove, replaceDocument, run } =
  useStudio(initial.state === 'saved' ? initial.document : createAppointmentExample())
if (journey.value.nodes.some((item) => item.id === 'availability')) select({ kind: 'node', id: 'availability' })

const dark = ref(matchMedia('(prefers-color-scheme: dark)').matches)
const view = ref<'map' | 'list'>(matchMedia('(max-width: 759px)').matches ? 'list' : 'map')
const zoom = ref(1)
const panelMode = ref<'properties' | 'inspector'>('properties')
const draft = useLocalDraft(initial, () => journey.value, replaceJourney, createAppointmentExample)
const pendingRemoval = ref<Selection | null>(null)
const canvas = useTemplateRef('canvas')
const addMenu = useTemplateRef<HTMLDetailsElement>('addMenu')
const dialog = useTemplateRef<HTMLDialogElement>('dialog')
const startButton = useTemplateRef<HTMLButtonElement>('startButton')
const warning = useTemplateRef<HTMLElement>('warning')
let dialogTrigger: HTMLElement | SVGElement | null = null

watchEffect(() => {
  document.documentElement.dataset.theme = dark.value ? 'dark' : 'light'
})

function replaceJourney(next: JourneyDocument) {
  if (!replaceDocument(next)) return false
  panelMode.value = 'properties'
  void nextTick(() => canvas.value?.fit())
  return true
}

async function selectPanel(mode: 'properties' | 'inspector', moveFocus = false) {
  panelMode.value = mode
  if (moveFocus) {
    await nextTick()
    document.getElementById(mode === 'inspector' ? 'inspector-heading' : 'properties-heading')?.focus()
  }
}

function panelKeys(event: KeyboardEvent) {
  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
  event.preventDefault()
  const mode = event.key === 'Home' ? 'properties' : event.key === 'End' ? 'inspector'
    : panelMode.value === 'inspector' ? 'properties' : 'inspector'
  void selectPanel(mode, true)
}

const isNarrow = () => matchMedia('(max-width: 759px)').matches
const scrollBehavior = () => matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'

function openAddMenu() {
  if (!addMenu.value) return
  addMenu.value.open = true
  addMenu.value.querySelector('summary')?.focus()
}

function closeAddMenu() {
  if (addMenu.value) addMenu.value.open = false
}

async function focusPanel(scroll = false, field?: 'node-title' | 'edge-label') {
  await nextTick()
  const heading = document.getElementById('properties-heading')
  const target = field && !scroll ? document.getElementById(field) ?? heading : heading
  target?.focus({ preventScroll: true })
  if (scroll) heading?.scrollIntoView({ block: 'start', behavior: scrollBehavior() })
}

async function create(type: NodeType) {
  const id = addNode(type, t(type))
  closeAddMenu()
  await nextTick()
  if (id && view.value === 'map') canvas.value?.locate(id)
  panelMode.value = 'properties'
  await focusPanel(isNarrow(), id ? 'node-title' : undefined)
}

function selectNode(id: string, fromList = false) {
  panelMode.value = 'properties'
  select({ kind: 'node', id })
  if (fromList && isNarrow()) void focusPanel(true)
}

function selectEdge(id: string) {
  panelMode.value = 'properties'
  select({ kind: 'edge', id })
}

function moveNode(id: string, position: Point, announce = false) {
  const current = journey.value.nodes.find((item) => item.id === id)
  if (current?.position.x === position.x && current.position.y === position.y) return
  commit({ type: 'move-node', id, position }, announce ? 'nodeMoved' : undefined)
}

function nudge(dx: number, dy: number) {
  if (node.value) moveNode(node.value.id, { x: node.value.position.x + dx, y: node.value.position.y + dy }, true)
}

async function locate(id: string, kind: 'node' | 'edge' = 'node') {
  view.value = 'map'
  await nextTick()
  if (kind === 'edge') canvas.value?.locateEdge(id)
  else canvas.value?.locate(id)
  const heading = document.getElementById('map-title')
  heading?.focus({ preventScroll: true })
  if (isNarrow()) heading?.scrollIntoView({ block: 'start', behavior: scrollBehavior() })
}

function connectFromPanel(target: string, label: string) {
  if (node.value && addEdge(node.value.id, target, label)) void focusPanel(false)
}

function editNode(title: string, description: string) {
  if (node.value) commit({ type: 'edit-node', id: node.value.id, title, description })
}

function editEdge(label: string) {
  if (edge.value) commit({ type: 'edit-edge', id: edge.value.id, label })
}

async function requestRemove(item: Selection | null) {
  if (!item || session.value || dialog.value?.open) return
  const active = document.activeElement
  dialogTrigger = active instanceof HTMLElement || active instanceof SVGElement ? active : null
  pendingRemoval.value = item
  await nextTick()
  if (!session.value) dialog.value?.showModal()
}

function confirmRemove() {
  if (pendingRemoval.value && remove(pendingRemoval.value)) dialog.value?.close()
}

async function startRun() {
  closeAddMenu()
  if (!run({ type: 'start' })) {
    await nextTick()
    warning.value?.focus()
  }
}

async function endRun() {
  if (run({ type: 'end' })) {
    await nextTick()
    startButton.value?.focus()
  }
}

function locateIssue(id: string) {
  selectNode(id)
  void locate(id)
}

function locateDiagnostic(target: DiagnosticTarget) {
  select(target)
  void locate(target.id, target.kind)
}

async function editDiagnostic(target: DiagnosticTarget) {
  select(target)
  panelMode.value = 'properties'
  await focusPanel(isNarrow(), target.kind === 'edge' ? 'edge-label' : undefined)
}

async function showDiagnostics() {
  await selectPanel('inspector', true)
}

async function afterDialog() {
  pendingRemoval.value = null
  await nextTick()
  if (dialogTrigger?.isConnected) dialogTrigger.focus()
  else await focusPanel()
  dialogTrigger = null
}
</script>

<template>
  <a class="skip" href="#workspace">{{ t('skip') }}</a>
  <header class="topbar">
    <div class="brand">
      <span aria-hidden="true" class="brand-mark"><i></i><i></i><i></i></span>
      <span>Flowcraft</span><span class="brand-detail">Visual Journey Studio</span>
    </div>
    <div class="top-actions">
      <button type="button" :aria-label="t('language')" :title="t('language')" @click="toggleLocale">
        <StudioIcon name="globe" /> {{ locale === 'en' ? 'EN' : 'PT' }}
      </button>
      <button type="button" :aria-label="t(dark ? 'light' : 'dark')" :title="t(dark ? 'light' : 'dark')" @click="dark = !dark">
        <StudioIcon :name="dark ? 'sun' : 'moon'" />
      </button>
    </div>
  </header>

  <main>
    <section class="project" aria-labelledby="journey-title">
      <div>
        <h1 id="journey-title">{{ journey.title }}</h1>
        <p class="project-description">{{ journey.description }}</p>
      </div>
    </section>

    <DraftControls :journey="journey" :draft="draft" :locked="!!session" :locale-not-saved="localeNotSaved" :replace="replaceJourney">
      <div v-if="!session" class="project-actions">
        <details ref="addMenu" class="add-menu" @keydown.esc.stop="closeAddMenu(); addMenu?.querySelector('summary')?.focus()">
          <summary class="button"><StudioIcon name="plus" /> {{ t('add') }}</summary>
          <div class="add-options" role="group" :aria-label="t('chooseType')">
            <button v-for="kind in NODE_TYPES" :key="kind" type="button" @click="create(kind)">
              <span class="node-icon" :data-type="kind"><StudioIcon :name="kind" /></span> {{ t(kind) }}
            </button>
          </div>
        </details>
        <button ref="startButton" type="button" class="button primary" @click="startRun">
          <StudioIcon name="play" /> {{ t('simulateJourney') }}
        </button>
      </div>
    </DraftControls>

    <div v-if="!session && simulationIssue" class="simulation-warning">
      <div ref="warning" role="alert" tabindex="-1" class="simulation-warning-message">
        <StudioIcon name="error" />
        <div><strong>{{ t('simulationBlockedTitle') }}</strong><p>{{ t(simulationIssue.code) }}</p></div>
      </div>
      <div class="notice-actions">
        <button type="button" class="button" @click="showDiagnostics"><StudioIcon name="warn" /> {{ t('viewDiagnostics') }}</button>
        <button v-if="simulationIssue.nodeId" type="button" class="button ghost" @click="locateIssue(simulationIssue.nodeId)">
          <StudioIcon name="locate" /> {{ t('locate') }}
        </button>
      </div>
    </div>

    <section id="workspace" class="workspace" :data-simulating="!!session" :aria-label="t('workspace')" tabindex="-1">
      <SimulationPanel v-if="session" :session="session" :issue="simulationIssue"
        @advance="run({ type: 'advance', edgeId: $event })" @restart="run({ type: 'restart' })" @end="endRun" @locate="locate" />
      <aside class="index" :aria-label="t('index')">
        <div class="index-heading"><h2>{{ t('index') }}</h2><p>{{ journey.nodes.length }}</p></div>
        <NodeIndex :nodes="journey.nodes" :selected="node?.id" :path="path" surface="index" @select="selectNode" />
      </aside>

      <section class="map" aria-labelledby="map-title">
        <header class="map-toolbar">
          <h2 class="map-title" id="map-title" tabindex="-1"><StudioIcon name="route" /> {{ t('diagram') }}</h2>
          <div class="toggle-view" role="group" :aria-label="t('display')">
            <button type="button" :aria-pressed="view === 'map'" @click="view = 'map'"><StudioIcon name="route" /> {{ t('map') }}</button>
            <button type="button" :aria-pressed="view === 'list'" @click="view = 'list'"><StudioIcon name="list" /> {{ t('list') }}</button>
          </div>
        </header>

        <div v-if="!journey.nodes.length" class="empty-map">
          <span class="empty-map-icon"><StudioIcon name="route" /></span>
          <div><h3>{{ t('emptyMap') }}</h3><p class="note">{{ t('emptyMapHint') }}</p></div>
          <button type="button" class="button" @click="openAddMenu"><StudioIcon name="plus" /> {{ t('firstNode') }}</button>
        </div>
        <JourneyCanvas v-else-if="view === 'map'" ref="canvas" :journey="journey" :selection="selection" :path="path" :dark="dark"
          @select="select" @move="moveNode" @connect="addEdge" @remove="requestRemove" @zoom="zoom = $event" />
        <div v-else class="list-map">
          <NodeIndex :nodes="journey.nodes" :selected="node?.id" :path="path" surface="list" @select="selectNode($event, true)" />
        </div>

        <footer class="map-footer">
          <p class="footer-info"><StudioIcon name="route" />
            {{ journey.nodes.length }} {{ locale === 'en' ? (journey.nodes.length === 1 ? 'node' : 'nodes') : (journey.nodes.length === 1 ? 'nó' : 'nós') }}
            · {{ journey.edges.length }} {{ locale === 'en' ? (journey.edges.length === 1 ? 'connection' : 'connections') : (journey.edges.length === 1 ? 'conexão' : 'conexões') }}
          </p>
          <div v-if="view === 'map' && journey.nodes.length" class="zoom" role="group" :aria-label="t('zoom')">
            <button type="button" :title="t('zoomOut')" :aria-label="t('zoomOut')" @click="canvas?.zoomOut()"><StudioIcon name="minus" /></button>
            <output data-testid="zoom-value">{{ Math.round(100 * zoom) }}%</output>
            <button type="button" :title="t('zoomIn')" :aria-label="t('zoomIn')" @click="canvas?.zoomIn()"><StudioIcon name="plus" /></button>
            <button type="button" :title="t('fit')" :aria-label="t('fit')" @click="canvas?.fit()"><StudioIcon name="fit" /></button>
          </div>
        </footer>
      </section>

      <aside v-if="!session" class="panel" :aria-label="t(panelMode === 'inspector' ? 'flowInspector' : 'props')">
        <div class="inspection-tabs" role="tablist" :aria-label="t('workPanels')" @keydown="panelKeys">
          <button id="properties-heading" type="button" role="tab" aria-controls="properties-panel"
            :aria-selected="panelMode === 'properties'" :tabindex="panelMode === 'properties' ? 0 : -1" @click="selectPanel('properties')">
            <StudioIcon name="sliders" /> {{ t('props') }}
          </button>
          <button id="inspector-heading" type="button" role="tab" aria-controls="inspector-panel"
            :aria-selected="panelMode === 'inspector'" :tabindex="panelMode === 'inspector' ? 0 : -1" @click="selectPanel('inspector')">
            <StudioIcon name="warn" /> {{ t('flowInspector') }}
            <span v-if="panelMode !== 'inspector' && inspection.diagnostics.some(issue => issue.severity === 'error')"
              class="blocking-dot" role="img" :aria-label="t('blockingError')"></span>
          </button>
        </div>
        <PropertiesPanel v-show="panelMode === 'properties'" :journey="journey" :node="node" :edge="edge" :error="error"
          @edit-node="editNode" @edit-edge="editEdge" @edge-selected="selectEdge" @node-selected="selectNode"
          @connect="connectFromPanel" @move="nudge" @locate="locate" @remove="requestRemove(selection)" />
        <FlowInspector v-show="panelMode === 'inspector'" :journey="journey" :diagnostics="inspection.diagnostics" :selected="selection" @locate="locateDiagnostic" @edit="editDiagnostic" />
      </aside>
    </section>

    <p class="sr-only" role="status">{{ status ? t(status) : '' }}</p>
  </main>

  <dialog ref="dialog" class="delete-dialog" aria-labelledby="remove-heading" @close="afterDialog">
    <h2 id="remove-heading">{{ t('removeTitle') }}</h2>
    <p v-if="pendingRemoval?.kind === 'node'">
      <strong>{{ journey.nodes.find((item) => item.id === pendingRemoval?.id)?.title }}</strong>
      <span>{{ t('removeNodeBody') }}</span>
    </p>
    <p v-else>{{ t('removeEdge') }}</p>
    <div class="dialog-actions">
      <button type="button" class="button" autofocus @click="dialog?.close()">{{ t('cancel') }}</button>
      <button type="button" class="button destructive" @click="confirmRemove">{{ t('remove') }}</button>
    </div>
  </dialog>
</template>
