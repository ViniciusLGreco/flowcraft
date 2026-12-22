<script setup lang="ts">
const paths = {
  download: 'M12 3v12m-4-4 4 4 4-4M5 16v4h14v-4',
  upload: 'M12 16V4m-4 4 4-4 4 4M5 16v4h14v-4',
  warn: 'M12 4 3 20h18Z M12 10v4m0 3h.01',
  globe: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM3 12h18M12 3c2.5 2.8 3.5 5.8 3.5 9s-1 6.2-3.5 9c-2.5-2.8-3.5-5.8-3.5-9s1-6.2 3.5-9Z',
  moon: 'M20 15a8.5 8.5 0 0 1-11-11 8.7 8.7 0 1 0 11 11Z',
  sun: 'M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
  play: 'm9 5 11 7-11 7Z',
  check: 'm5 12 5 5L20 7',
  restart: 'M4 10a8 8 0 1 1 1 8M4 4v6h6',
  close: 'm6 6 12 12M6 18 18 6',
  route: 'M7 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0ZM21 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0ZM7 17h3a3.5 3.5 0 0 0 0-7H9a2 2 0 0 1 0-4h8',
  list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
  start: 'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0ZM8 12h7m-3-3 3 3-3 3',
  step: 'M7 5h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Zm2 5h6m-6 4h4',
  decision: 'm12 3 9 9-9 9-9-9Z M12 8v4m0 4h.01',
  end: 'M6 21V4m0 1c4-4 7 4 12 0v11c-5 4-8-4-12 0',
  next: 'M4 12h15m-6-6 6 6-6 6',
  chevron: 'm9 6 6 6-6 6',
  fit: 'M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5',
  minus: 'M5 12h14',
  plus: 'M5 12h14m-7-7v14',
  sliders: 'M4 7h16M4 17h16M9 4v6m6 4v6',
  error: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 7v6m0 4h.01',
  link: 'm9 15 6-6m-8 4L5 15a3 3 0 0 0 4 4l3-3m0-8 3-3a3 3 0 0 1 4 4l-2 2',
  locate: 'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0ZM12 3v3m0 12v3M3 12h3m12 0h3',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 10v6m4-6v6',
  north: 'M12 20V4m-6 6 6-6 6 6',
  south: 'M12 4v16m-6-6 6 6 6-6',
  west: 'M20 12H4m6-6-6 6 6 6',
  east: 'M4 12h16m-6-6 6 6-6 6',
}
defineProps<{ name: keyof typeof paths }>()
</script>

<template>
  <svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">
    <path :d="paths[name]" />
  </svg>
</template>
