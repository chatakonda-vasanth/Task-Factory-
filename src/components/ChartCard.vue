<script setup lang="ts">
import { computed } from 'vue';

const props = defineProps<{
  /** Self-contained SVG markup produced by the engine. */
  svg: string;
  /** Chart title. */
  title: string;
  /** Accessible description of the chart contents. */
  description: string;
}>();

const imageSource = computed(
  () => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(props.svg)}`,
);
</script>

<template>
  <figure class="card chart-card">
    <h2 class="card-title">{{ props.title }}</h2>
    <img
      class="chart-image"
      :src="imageSource"
      :alt="props.description"
      width="720"
      height="420"
      decoding="async"
    />
    <figcaption class="caption">
      Rendered as an image, so the answer must come from reading the chart.
    </figcaption>
  </figure>
</template>

<style scoped>
.chart-card {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.chart-image {
  display: block;
  width: 100%;
  height: auto;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  background-color: var(--color-surface);
}

.caption {
  color: var(--color-text-muted);
  font-size: var(--text-xs);
}
</style>
