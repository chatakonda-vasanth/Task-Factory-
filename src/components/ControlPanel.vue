<script setup lang="ts">
import { computed } from 'vue';

import { DIFFICULTIES, type Difficulty } from '../engine';
import { DIFFICULTY_LABELS } from '../composables/useTaskFactory';

const props = defineProps<{
  /** Currently selected difficulty. */
  difficulty: Difficulty;
  /** Raw seed text shown in the input. */
  seedInput: string;
  /** Validation message for the seed field, or `null` when valid. */
  seedError: string | null;
}>();

const emit = defineEmits<{
  /** Fired when another difficulty is picked. */
  'update:difficulty': [difficulty: string];
  /** Fired on every seed keystroke. */
  'update:seedInput': [seedInput: string];
  /** Fired when the form is submitted. */
  generate: [];
}>();

const describedBy = computed(() =>
  props.seedError === null ? 'seed-hint' : 'seed-hint seed-error',
);

function onDifficultyChange(event: Event): void {
  const target = event.target;

  if (target instanceof HTMLSelectElement) {
    emit('update:difficulty', target.value);
  }
}

function onSeedInput(event: Event): void {
  const target = event.target;

  if (target instanceof HTMLInputElement) {
    emit('update:seedInput', target.value);
  }
}
</script>

<template>
  <form class="card control-panel" novalidate @submit.prevent="emit('generate')">
    <h2 class="card-title">Task controls</h2>

    <div class="field">
      <label class="label" for="difficulty">Difficulty</label>
      <select
        id="difficulty"
        class="control"
        :value="props.difficulty"
        @change="onDifficultyChange"
      >
        <option v-for="level in DIFFICULTIES" :key="level" :value="level">
          {{ DIFFICULTY_LABELS[level] }}
        </option>
      </select>
    </div>

    <div class="field">
      <label class="label" for="seed">Seed</label>
      <input
        id="seed"
        class="control"
        type="text"
        inputmode="numeric"
        autocomplete="off"
        spellcheck="false"
        :value="props.seedInput"
        :aria-invalid="props.seedError !== null"
        :aria-describedby="describedBy"
        @input="onSeedInput"
      />
      <p id="seed-hint" class="hint">
        The same seed and difficulty always reproduce the same task.
      </p>
      <p v-if="props.seedError !== null" id="seed-error" class="error">
        <span aria-hidden="true">⚠</span> {{ props.seedError }}
      </p>
    </div>

    <button class="button" type="submit">Generate task</button>
  </form>
</template>

<style scoped>
.control-panel {
  display: flex;
  flex-direction: column;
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
  transition:
    border-color var(--transition-fast),
    box-shadow var(--transition-fast);
}

.control:hover {
  border-color: var(--color-primary);
}

.control[aria-invalid='true'] {
  border-color: var(--color-error);
}

.hint {
  color: var(--color-text-muted);
  font-size: var(--text-xs);
}

.error {
  display: flex;
  gap: var(--space-2);
  padding: var(--space-2) var(--space-3);
  border-radius: var(--radius-sm);
  background-color: var(--color-error-soft);
  color: var(--color-error);
  font-size: var(--text-sm);
  font-weight: 500;
}

.button {
  min-height: var(--control-height);
  padding-inline: var(--space-5);
  border: 1px solid transparent;
  border-radius: var(--radius-sm);
  background-color: var(--color-primary);
  color: var(--color-on-primary);
  font-family: inherit;
  font-size: var(--text-base);
  font-weight: 600;
  cursor: pointer;
  transition:
    background-color var(--transition-fast),
    box-shadow var(--transition-fast);
}

.button:hover {
  background-color: var(--color-primary-strong);
  box-shadow: var(--shadow-raised);
}
</style>
