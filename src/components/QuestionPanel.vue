<script setup lang="ts">
import type { Difficulty, Question } from '../engine';
import { DIFFICULTY_LABELS } from '../composables/useTaskFactory';

const props = defineProps<{
  /** Question generated for the current chart. */
  question: Question;
  /** Difficulty profile of the task. */
  difficulty: Difficulty;
  /** Seed that reproduces the task. */
  seed: number;
  /** Deterministic identifier of the task package. */
  taskId: string;
}>();
</script>

<template>
  <section class="card question-panel" aria-labelledby="question-heading">
    <div class="question-head">
      <h2 id="question-heading" class="card-title">Question</h2>
      <p class="badge">{{ DIFFICULTY_LABELS[props.difficulty] }}</p>
    </div>

    <p class="prompt">{{ props.question.prompt }}</p>

    <p class="meta">
      Seed <strong class="meta-value">{{ props.seed }}</strong>
      <span aria-hidden="true">·</span>
      <span class="visually-hidden">Task identifier</span>
      <code class="meta-value">{{ props.taskId }}</code>
    </p>
  </section>
</template>

<style scoped>
.question-panel {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.question-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
}

.badge {
  padding: var(--space-1) var(--space-3);
  border-radius: var(--radius-pill);
  background-color: var(--color-primary-soft);
  color: var(--color-primary-text);
  font-size: var(--text-xs);
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.prompt {
  font-size: var(--text-lg);
  line-height: var(--leading-tight);
}

.meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
  color: var(--color-text-muted);
  font-size: var(--text-sm);
}

.meta-value {
  font-family: var(--font-mono);
  font-size: var(--text-xs);
  color: var(--color-text);
}
</style>
