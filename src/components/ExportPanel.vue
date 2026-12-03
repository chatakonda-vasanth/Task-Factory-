<script setup lang="ts">
const props = defineProps<{
  /** Number of tasks generated in this session. */
  taskCount: number;
  /** Number of saved runs. */
  runCount: number;
}>();

const emit = defineEmits<{
  /** Fired when the generated tasks should be downloaded. */
  exportDataset: [];
  /** Fired when the saved runs should be downloaded. */
  exportResults: [];
}>();
</script>

<template>
  <div class="card export-panel">
    <p class="hint">
      Tasks generated this session: <strong>{{ props.taskCount }}</strong>. Saved runs:
      <strong>{{ props.runCount }}</strong>.
    </p>

    <div class="actions">
      <button
        type="button"
        class="button"
        :disabled="props.taskCount === 0"
        @click="emit('exportDataset')"
      >
        Export dataset
      </button>
      <button
        type="button"
        class="button"
        :disabled="props.runCount === 0"
        @click="emit('exportResults')"
      >
        Export results
      </button>
    </div>
  </div>
</template>

<style scoped>
.export-panel {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.hint {
  color: var(--color-text-muted);
  font-size: var(--text-sm);
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-3);
}

.button {
  min-height: var(--control-height);
  padding-inline: var(--space-5);
  border: 1px solid var(--color-primary);
  border-radius: var(--radius-sm);
  background-color: var(--color-primary-soft);
  color: var(--color-primary-text);
  font-family: inherit;
  font-size: var(--text-sm);
  font-weight: 600;
  cursor: pointer;
}

.button:hover:not(:disabled) {
  background-color: var(--color-surface-muted);
}

.button:disabled {
  border-color: var(--color-border);
  background-color: var(--color-surface-muted);
  color: var(--color-text-muted);
  cursor: not-allowed;
}
</style>
