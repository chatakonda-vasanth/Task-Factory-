<script setup lang="ts">
import { computed } from 'vue';

import { formatGradeValue, type GradeResult } from '../evaluation/gradeAnswer';
import type { EvaluationStatus } from '../composables/useEvaluation';

const props = defineProps<{
  /** Current state of the evaluation flow. */
  status: EvaluationStatus;
  /** Graded result, available once the status is `graded`. */
  grade: GradeResult | null;
  /** Friendly error text, available once the status is `error`. */
  errorMessage: string | null;
  /** Whether the model can be asked right now. */
  canEvaluate: boolean;
}>();

const emit = defineEmits<{
  /** Fired when the user asks the model to read the chart. */
  evaluate: [];
}>();

const STATUS_TEXT: Readonly<Record<EvaluationStatus, string>> = {
  idle: 'Send the chart and question to the model to see whether it reads them correctly.',
  evaluating: 'Asking the model to read the chart…',
  graded: 'The model answer has been graded against the verified answer.',
  error: 'The model could not be checked this time.',
};

const statusText = computed(() => STATUS_TEXT[props.status]);
const askLabel = computed(() =>
  props.status === 'evaluating' ? 'Asking the model…' : 'Ask the AI model',
);
const actualText = computed(() =>
  props.grade === null ? '' : formatGradeValue(props.grade.actual),
);
</script>

<template>
  <section class="card model-card" aria-labelledby="model-heading">
    <div class="model-head">
      <h2 id="model-heading" class="card-title">Model check</h2>
      <button
        type="button"
        class="ask"
        :disabled="!props.canEvaluate"
        :aria-busy="props.status === 'evaluating'"
        aria-describedby="model-status"
        @click="emit('evaluate')"
      >
        {{ askLabel }}
      </button>
    </div>

    <p id="model-status" class="status" role="status">{{ statusText }}</p>

    <div
      v-if="props.status === 'error' && props.errorMessage !== null"
      class="failure"
      role="alert"
    >
      <span aria-hidden="true">⚠</span>
      <span>{{ props.errorMessage }}</span>
    </div>

    <div v-else-if="props.grade !== null" class="verdict">
      <p
        class="verdict-badge"
        :class="props.grade.correct ? 'verdict-badge--correct' : 'verdict-badge--incorrect'"
      >
        <span aria-hidden="true">{{ props.grade.correct ? '✓' : '✗' }}</span>
        <span>{{ props.grade.correct ? 'Correct' : 'Incorrect' }}</span>
      </p>

      <dl class="answers">
        <div class="answer-row">
          <dt class="answer-label">Model answer</dt>
          <dd class="answer-value">{{ actualText }}</dd>
        </div>
        <div class="answer-row">
          <dt class="answer-label">Expected answer</dt>
          <dd class="answer-value">{{ props.grade.expected }}</dd>
        </div>
      </dl>
    </div>

    <slot />
  </section>
</template>

<style scoped>
.model-card {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.model-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
}

.ask {
  min-height: var(--control-height);
  padding-inline: var(--space-4);
  border: 1px solid transparent;
  border-radius: var(--radius-sm);
  background-color: var(--color-primary);
  color: var(--color-on-primary);
  font-family: inherit;
  font-size: var(--text-sm);
  font-weight: 600;
  cursor: pointer;
  transition:
    background-color var(--transition-fast),
    box-shadow var(--transition-fast);
}

.ask:hover:not(:disabled) {
  background-color: var(--color-primary-strong);
  box-shadow: var(--shadow-raised);
}

.ask:disabled {
  background-color: var(--color-surface-muted);
  color: var(--color-text-muted);
  cursor: not-allowed;
}

.status {
  color: var(--color-text-muted);
  font-size: var(--text-sm);
}

.failure {
  display: flex;
  gap: var(--space-2);
  padding: var(--space-3) var(--space-4);
  border-radius: var(--radius-sm);
  background-color: var(--color-error-soft);
  color: var(--color-error);
  font-size: var(--text-sm);
  font-weight: 500;
}

.verdict {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-4);
}

.answers {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-4);
}

.answer-row {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
}

.answer-label {
  color: var(--color-text-muted);
  font-size: var(--text-xs);
  text-transform: uppercase;
  letter-spacing: 0.06em;
}

.answer-value {
  font-family: var(--font-mono);
  font-size: var(--text-lg);
  font-weight: 700;
}
</style>
