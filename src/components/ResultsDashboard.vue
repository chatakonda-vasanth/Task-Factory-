<script setup lang="ts">
import { computed, ref } from 'vue';

import { DIFFICULTY_LABELS, QUESTION_KIND_LABELS } from '../domain/labels';
import { formatGradeValue } from '../evaluation/gradeAnswer';
import {
  accuracyByDifficulty,
  accuracyByQuestionKind,
  formatAccuracy,
  summarizeRuns,
} from '../stats/accuracy';
import type { RunRecord } from '../storage/runRepository';

const props = defineProps<{
  /** Saved runs, newest first. */
  runs: readonly RunRecord[];
  /** Whether the history is being loaded. */
  isLoading: boolean;
  /** Friendly storage error, or `null`. */
  errorMessage: string | null;
}>();

const emit = defineEmits<{
  /** Fired when one run should be deleted. */
  delete: [id: string];
  /** Fired when every run should be deleted after confirmation. */
  clear: [];
}>();

const summary = computed(() => summarizeRuns(props.runs));
const difficultyGroups = computed(() => accuracyByDifficulty(props.runs));
const kindGroups = computed(() => accuracyByQuestionKind(props.runs));
const hasRuns = computed(() => props.runs.length > 0);
const isConfirmingClear = ref(false);

/**
 * Turns an accuracy into the inline width of its bar.
 *
 * @param accuracy - Share between 0 and 1.
 * @returns Style binding for the filled part of the bar.
 */
function barWidth(accuracy: number): { width: string } {
  return { width: formatAccuracy(accuracy) };
}

/** Asks for a second press before deleting the whole history. */
function requestClear(): void {
  if (!isConfirmingClear.value) {
    isConfirmingClear.value = true;
    return;
  }

  isConfirmingClear.value = false;
  emit('clear');
}
</script>

<template>
  <div class="dashboard">
    <p v-if="props.errorMessage !== null" class="card notice" role="alert">
      <span aria-hidden="true">⚠</span>
      {{ props.errorMessage }}
    </p>
    <p v-else-if="props.isLoading && !hasRuns" class="card notice" role="status">
      Loading saved runs…
    </p>
    <div v-else-if="!hasRuns" class="card notice">
      <p class="notice-title">No runs yet</p>
      <p>
        Run a batch, or ask the model about a single task, and every graded answer is stored here
        with the seed that reproduces it.
      </p>
    </div>

    <template v-else>
      <div class="summary">
        <article class="card summary-card">
          <h3 class="summary-label">Total runs</h3>
          <p class="summary-value">{{ summary.total }}</p>
        </article>
        <article class="card summary-card">
          <h3 class="summary-label">Overall accuracy</h3>
          <p class="summary-value">{{ formatAccuracy(summary.accuracy) }}</p>
          <p class="summary-note">{{ summary.correct }} of {{ summary.total }} correct</p>
        </article>
      </div>

      <div class="card group-card">
        <h3 class="card-title">Accuracy by difficulty</h3>
        <div class="bars" aria-hidden="true">
          <div v-for="group in difficultyGroups" :key="group.key" class="bar-row">
            <span class="bar-label">{{ group.label }}</span>
            <span class="bar-track">
              <span class="bar-fill" :style="barWidth(group.accuracy)"></span>
            </span>
            <span class="bar-value">
              {{ formatAccuracy(group.accuracy) }}
              <span class="bar-count">({{ group.correct }}/{{ group.total }})</span>
            </span>
          </div>
        </div>

        <table class="accuracy-table">
          <caption class="table-caption">
            Accuracy by difficulty
          </caption>
          <thead>
            <tr>
              <th scope="col">Difficulty</th>
              <th scope="col">Correct</th>
              <th scope="col">Runs</th>
              <th scope="col">Accuracy</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="group in difficultyGroups" :key="group.key">
              <th scope="row">{{ group.label }}</th>
              <td>{{ group.correct }}</td>
              <td>{{ group.total }}</td>
              <td>{{ formatAccuracy(group.accuracy) }}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="card group-card">
        <h3 class="card-title">Accuracy by question kind</h3>
        <div class="bars" aria-hidden="true">
          <div v-for="group in kindGroups" :key="group.key" class="bar-row">
            <span class="bar-label">{{ group.label }}</span>
            <span class="bar-track">
              <span class="bar-fill" :style="barWidth(group.accuracy)"></span>
            </span>
            <span class="bar-value">
              {{ formatAccuracy(group.accuracy) }}
              <span class="bar-count">({{ group.correct }}/{{ group.total }})</span>
            </span>
          </div>
        </div>

        <table class="accuracy-table">
          <caption class="table-caption">
            Accuracy by question kind
          </caption>
          <thead>
            <tr>
              <th scope="col">Question kind</th>
              <th scope="col">Correct</th>
              <th scope="col">Runs</th>
              <th scope="col">Accuracy</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="group in kindGroups" :key="group.key">
              <th scope="row">{{ group.label }}</th>
              <td>{{ group.correct }}</td>
              <td>{{ group.total }}</td>
              <td>{{ formatAccuracy(group.accuracy) }}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="card history-card">
        <div class="history-head">
          <h3 class="card-title">Run history</h3>
          <button type="button" class="clear" @click="requestClear">
            {{ isConfirmingClear ? 'Confirm clear all' : 'Clear all' }}
          </button>
        </div>

        <p v-if="isConfirmingClear" class="confirm" role="status">
          Press the button again to delete every saved run.
          <button type="button" class="link" @click="isConfirmingClear = false">Keep runs</button>
        </p>

        <ul class="history">
          <li v-for="run in props.runs" :key="run.id" class="history-item">
            <div class="history-meta">
              <span class="seed">Seed {{ run.seed }}</span>
              <span>{{ DIFFICULTY_LABELS[run.difficulty] }}</span>
              <span>{{ QUESTION_KIND_LABELS[run.questionKind] }}</span>
              <span>{{ run.model }}</span>
            </div>

            <p class="history-answers">
              Expected <strong>{{ run.expectedAnswer }}</strong> · Model
              <strong>{{ formatGradeValue(run.modelAnswer) }}</strong>
            </p>

            <p
              class="verdict-badge"
              :class="run.correct ? 'verdict-badge--correct' : 'verdict-badge--incorrect'"
            >
              <span aria-hidden="true">{{ run.correct ? '✓' : '✗' }}</span>
              <span>{{ run.correct ? 'Correct' : 'Incorrect' }}</span>
            </p>

            <button type="button" class="delete" @click="emit('delete', run.id)">
              Delete<span class="visually-hidden"> run with seed {{ run.seed }}</span>
            </button>
          </li>
        </ul>
      </div>
    </template>
  </div>
</template>

<style scoped>
.dashboard {
  display: grid;
  gap: var(--space-4);
}

.notice {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  color: var(--color-text-muted);
  font-size: var(--text-sm);
}

.notice-title {
  color: var(--color-text);
  font-size: var(--text-base);
  font-weight: 700;
}

.summary {
  display: grid;
  gap: var(--space-4);
}

.summary-card {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
}

.summary-label {
  color: var(--color-text-muted);
  font-size: var(--text-xs);
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.summary-value {
  font-size: var(--text-2xl);
  font-weight: 700;
  line-height: var(--leading-tight);
}

.summary-note {
  color: var(--color-text-muted);
  font-size: var(--text-xs);
}

.group-card {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.bars {
  display: grid;
  gap: var(--space-3);
}

.bar-row {
  display: grid;
  grid-template-columns: minmax(90px, 140px) 1fr auto;
  align-items: center;
  gap: var(--space-3);
  font-size: var(--text-sm);
}

.bar-label {
  font-weight: 600;
}

.bar-track {
  display: block;
  height: var(--space-3);
  border-radius: var(--radius-pill);
  background-color: var(--color-surface-muted);
  overflow: hidden;
}

.bar-fill {
  display: block;
  height: 100%;
  border-radius: var(--radius-pill);
  background-color: var(--color-primary);
}

.bar-value {
  color: var(--color-text-muted);
  font-variant-numeric: tabular-nums;
}

.bar-count {
  font-size: var(--text-xs);
}

.accuracy-table {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--text-sm);
}

.table-caption {
  padding-bottom: var(--space-2);
  color: var(--color-text-muted);
  font-size: var(--text-xs);
  text-align: start;
}

.accuracy-table th,
.accuracy-table td {
  padding: var(--space-2) var(--space-3);
  border-bottom: 1px solid var(--color-border);
  text-align: start;
}

.accuracy-table thead th {
  color: var(--color-text-muted);
  font-size: var(--text-xs);
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.history-card {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.history-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
}

.clear,
.delete,
.link {
  min-height: var(--control-height);
  padding-inline: var(--space-4);
  border: 1px solid var(--color-border-strong);
  border-radius: var(--radius-sm);
  background-color: var(--color-surface);
  color: var(--color-text);
  font-family: inherit;
  font-size: var(--text-sm);
  font-weight: 600;
  cursor: pointer;
}

.clear:hover,
.delete:hover {
  border-color: var(--color-error);
  color: var(--color-error);
}

.link {
  min-height: auto;
  padding: var(--space-1) var(--space-2);
  border-color: transparent;
  color: var(--color-primary-text);
  text-decoration: underline;
}

.confirm {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
  color: var(--color-error);
  font-size: var(--text-sm);
}

.history {
  display: grid;
  gap: var(--space-3);
  margin: 0;
  padding: 0;
  list-style: none;
}

.history-item {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-3);
  padding: var(--space-3);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  background-color: var(--color-surface-muted);
}

.history-meta {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
  color: var(--color-text-muted);
  font-size: var(--text-xs);
}

.seed {
  color: var(--color-text);
  font-family: var(--font-mono);
  font-weight: 700;
}

.history-answers {
  flex: 1 1 220px;
  font-size: var(--text-sm);
}

.delete {
  margin-inline-start: auto;
}

@media (min-width: 768px) {
  .summary {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
