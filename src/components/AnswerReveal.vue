<script setup lang="ts">
import type { Answer } from '../engine';

const props = defineProps<{
  /** Verified answer for the current question. */
  answer: Answer;
  /** Whether the answer is currently visible. */
  revealed: boolean;
}>();

const emit = defineEmits<{
  /** Fired when the reveal button is activated. */
  toggle: [];
}>();
</script>

<template>
  <section class="card answer-panel" aria-labelledby="answer-heading">
    <div class="answer-head">
      <h2 id="answer-heading" class="card-title">Reference answer</h2>
      <button
        type="button"
        class="toggle"
        aria-controls="answer-body"
        :aria-expanded="props.revealed"
        @click="emit('toggle')"
      >
        {{ props.revealed ? 'Hide answer' : 'Reveal answer' }}
      </button>
    </div>

    <div id="answer-body" v-show="props.revealed" class="answer-body">
      <p class="answer-value">{{ props.answer.text }}</p>
      <p class="answer-reasoning">{{ props.answer.reasoning }}</p>
    </div>
  </section>
</template>

<style scoped>
.answer-panel {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.answer-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
}

.toggle {
  min-height: var(--control-height);
  padding-inline: var(--space-4);
  border: 1px solid var(--color-primary);
  border-radius: var(--radius-sm);
  background-color: var(--color-primary-soft);
  color: var(--color-primary-text);
  font-family: inherit;
  font-size: var(--text-sm);
  font-weight: 600;
  cursor: pointer;
  transition: background-color var(--transition-fast);
}

.toggle:hover {
  background-color: var(--color-surface-muted);
}

.answer-body {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  padding: var(--space-4);
  border-radius: var(--radius-sm);
  background-color: var(--color-success-soft);
  border-inline-start: 4px solid var(--color-success);
}

.answer-value {
  color: var(--color-success);
  font-size: var(--text-lg);
  font-weight: 700;
}

.answer-reasoning {
  font-size: var(--text-sm);
}
</style>
