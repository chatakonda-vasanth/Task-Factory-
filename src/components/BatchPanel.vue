<script setup lang="ts">
import { computed, ref } from 'vue';

import { DIFFICULTIES } from '../engine';
import {
  BATCH_GAP_MS,
  BATCH_SIZES,
  type BatchDifficulty,
  type BatchStatus,
} from '../composables/useBatchEvaluation';
import { batchOutcome, formatBatchProgress } from '../domain/batchOutcome';
import { DIFFICULTY_LABELS } from '../domain/labels';

const props = defineProps<{
  /** Lifecycle state of the batch. */
  status: BatchStatus;
  /** Whether a batch is running. */
  isRunning: boolean;
  /** Number of tasks in the current batch. */
  total: number;
  /** Number of tasks already attempted. */
  completed: number;
  /** Number of failed attempts. */
  failed: number;
  /** Seed of the first task in the next batch. */
  startSeed: number;
}>();

const emit = defineEmits<{
  /** Fired when the user starts a batch. */
  start: [options: { count: number; difficulty: BatchDifficulty }];
  /** Fired when the user cancels the running batch. */
  cancel: [];
}>();

const count = ref<number>(BATCH_SIZES[0]);
const difficulty = ref<BatchDifficulty>('all');

const progressMax = computed(() => Math.max(props.total, 1));
const progressText = computed(() =>
  formatBatchProgress(props.completed, props.total, props.failed),
);
const outcome = computed(() =>
  batchOutcome({ status: props.status, completed: props.completed, failed: props.failed }),
);
const seedRange = computed(() => `Seeds ${props.startSeed}–${props.startSeed + count.value - 1}`);
const gapSeconds = Math.round(BATCH_GAP_MS / 1000);
</script>

<template>
  <form class="card batch-panel" @submit.prevent="emit('start', { count, difficulty })">
    <h3 class="card-title">New batch</h3>

    <div class="fields">
      <div class="field">
        <label class="label" for="batch-count">Tasks</label>
        <select id="batch-count" v-model.number="count" class="control">
          <option v-for="size in BATCH_SIZES" :key="size" :value="size">{{ size }}</option>
        </select>
      </div>

      <div class="field">
        <label class="label" for="batch-difficulty">Difficulty</label>
        <select id="batch-difficulty" v-model="difficulty" class="control">
          <option value="all">All difficulties</option>
          <option v-for="level in DIFFICULTIES" :key="level" :value="level">
            {{ DIFFICULTY_LABELS[level] }}
          </option>
        </select>
      </div>
    </div>

    <p class="hint">
      {{ seedRange }}, one request every {{ gapSeconds }} seconds so the API limit is respected.
    </p>

    <div class="progress">
      <div class="progress-head">
        <label class="label" for="batch-progress">Progress</label>
        <span class="outcome" :class="`outcome--${outcome.tone}`">
          <span aria-hidden="true">{{ outcome.icon }}</span>
          <span>{{ outcome.label }}</span>
        </span>
      </div>
      <progress
        id="batch-progress"
        class="bar"
        :class="`bar--${outcome.tone}`"
        :value="props.completed"
        :max="progressMax"
        :data-tone="outcome.tone"
        aria-describedby="batch-progress-text"
      >
        {{ progressText }}
      </progress>
      <p id="batch-progress-text" class="progress-text">{{ progressText }}</p>
    </div>

    <div class="actions">
      <button type="submit" class="start" :disabled="props.isRunning">Start batch</button>
      <button type="button" class="cancel" :disabled="!props.isRunning" @click="emit('cancel')">
        Cancel
      </button>
    </div>
  </form>
</template>

<style scoped>
.batch-panel {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.fields {
  display: grid;
  gap: var(--space-4);
}

.field {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.label {
  font-size: var(--text-sm);
  font-weight: 600;
}

.control {
  min-height: var(--control-height);
  padding-inline: var(--space-3);
  border: 1px solid var(--color-border-strong);
  border-radius: var(--radius-sm);
  background-color: var(--color-surface);
  color: var(--color-text);
  font-family: inherit;
  font-size: var(--text-base);
}

.control:hover {
  border-color: var(--color-primary);
}

.hint {
  color: var(--color-text-muted);
  font-size: var(--text-xs);
}

.progress {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.progress-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
}

.bar {
  width: 100%;
  height: var(--space-3);
  border: none;
  border-radius: var(--radius-pill);
  background-color: var(--color-surface-muted);
  appearance: none;
  -webkit-appearance: none;
}

.bar::-webkit-progress-bar {
  background-color: var(--color-surface-muted);
  border-radius: var(--radius-pill);
}

.bar::-webkit-progress-value {
  background-color: var(--color-primary);
  border-radius: var(--radius-pill);
}

.bar::-moz-progress-bar {
  background-color: var(--color-primary);
  border-radius: var(--radius-pill);
}

.bar--neutral::-webkit-progress-value {
  background-color: var(--color-primary);
}

.bar--neutral::-moz-progress-bar {
  background-color: var(--color-primary);
}

.bar--success::-webkit-progress-value {
  background-color: var(--color-success);
}

.bar--success::-moz-progress-bar {
  background-color: var(--color-success);
}

.bar--warning::-webkit-progress-value {
  background-color: var(--color-warning);
}

.bar--warning::-moz-progress-bar {
  background-color: var(--color-warning);
}

.bar--error::-webkit-progress-value {
  background-color: var(--color-error);
}

.bar--error::-moz-progress-bar {
  background-color: var(--color-error);
}

.outcome {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  padding: var(--space-1) var(--space-3);
  border-radius: var(--radius-pill);
  background-color: var(--color-primary-soft);
  color: var(--color-primary-text);
  font-size: var(--text-xs);
  font-weight: 700;
  letter-spacing: 0.01em;
}

.outcome--success {
  background-color: var(--color-success-soft);
  color: var(--color-success);
}

.outcome--warning {
  background-color: var(--color-warning-soft);
  color: var(--color-warning);
}

.outcome--error {
  background-color: var(--color-error-soft);
  color: var(--color-error);
}

.progress-text {
  color: var(--color-text-muted);
  font-size: var(--text-sm);
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-3);
}

.start,
.cancel {
  min-height: var(--control-height);
  padding-inline: var(--space-5);
  border: 1px solid transparent;
  border-radius: var(--radius-sm);
  font-family: inherit;
  font-size: var(--text-sm);
  font-weight: 600;
  cursor: pointer;
}

.start {
  background-color: var(--color-primary);
  color: var(--color-on-primary);
}

.start:hover:not(:disabled) {
  background-color: var(--color-primary-strong);
}

.cancel {
  border-color: var(--color-border-strong);
  background-color: var(--color-surface);
  color: var(--color-text);
}

.cancel:hover:not(:disabled) {
  border-color: var(--color-primary);
}

.start:disabled,
.cancel:disabled {
  background-color: var(--color-surface-muted);
  color: var(--color-text-muted);
  cursor: not-allowed;
}

@media (min-width: 768px) {
  .fields {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
