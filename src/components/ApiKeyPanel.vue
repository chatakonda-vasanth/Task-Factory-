<script setup lang="ts">
import { ref } from 'vue';

const props = defineProps<{
  /** Whether a key is currently held in memory. */
  hasKey: boolean;
  /** Text announced by the live region after a key action. */
  status: string;
}>();

const emit = defineEmits<{
  /** Fired with the trimmed key when the user saves it. */
  save: [key: string];
  /** Fired when the user removes the key from memory. */
  remove: [];
}>();

const draft = ref('');

/** Saves the typed key and clears the field so it is not left on screen. */
function submit(): void {
  emit('save', draft.value);

  if (draft.value.trim().length > 0) {
    draft.value = '';
  }
}

/** Forgets the key held by the composable. */
function remove(): void {
  draft.value = '';
  emit('remove');
}
</script>

<template>
  <section class="api-key" aria-labelledby="api-key-heading">
    <h3 id="api-key-heading" class="key-title">Use your own Gemini key</h3>
    <p class="explanation">
      Your key stays in this browser tab and is sent only to Google. Create a free key in Google AI
      Studio.
    </p>

    <form class="key-form" @submit.prevent="submit">
      <div class="field">
        <label class="label" for="gemini-key">Gemini API key</label>
        <input
          id="gemini-key"
          v-model="draft"
          class="control"
          type="password"
          autocomplete="off"
          autocapitalize="off"
          spellcheck="false"
          aria-describedby="gemini-key-hint gemini-key-status"
        />
        <p id="gemini-key-hint" class="hint">
          Held in memory only, never written to storage, and lost when this tab reloads.
        </p>
      </div>

      <div class="actions">
        <button type="submit" class="primary">Save key</button>
        <button type="button" class="secondary" :disabled="!props.hasKey" @click="remove">
          Remove key
        </button>
      </div>
    </form>

    <p id="gemini-key-status" class="status" role="status" aria-live="polite">
      {{ props.status }}
    </p>
  </section>
</template>

<style scoped>
.api-key {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  padding: var(--space-4);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  background-color: var(--color-surface-muted);
}

.key-title {
  font-size: var(--text-base);
  line-height: var(--leading-tight);
}

.explanation {
  color: var(--color-text-muted);
  font-size: var(--text-sm);
}

.key-form {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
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

.hint,
.status {
  color: var(--color-text-muted);
  font-size: var(--text-xs);
}

.status {
  min-height: var(--space-4);
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-3);
}

.primary,
.secondary {
  min-height: var(--control-height);
  padding-inline: var(--space-5);
  border: 1px solid transparent;
  border-radius: var(--radius-sm);
  font-family: inherit;
  font-size: var(--text-sm);
  font-weight: 600;
  cursor: pointer;
}

.primary {
  background-color: var(--color-primary);
  color: var(--color-on-primary);
}

.primary:hover {
  background-color: var(--color-primary-strong);
}

.secondary {
  border-color: var(--color-border-strong);
  background-color: var(--color-surface);
  color: var(--color-text);
}

.secondary:hover:not(:disabled) {
  border-color: var(--color-primary);
}

.secondary:disabled {
  background-color: var(--color-surface-muted);
  color: var(--color-text-muted);
  cursor: not-allowed;
}
</style>
