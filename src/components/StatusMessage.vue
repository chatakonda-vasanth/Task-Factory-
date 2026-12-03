<script setup lang="ts">
/** States the status card can represent. */
type StatusTone = 'loading' | 'empty' | 'error';

const props = defineProps<{
  /** Which state to display. */
  tone: StatusTone;
  /** Message shown to the user. */
  message: string;
}>();

const ROLES: Readonly<Record<StatusTone, 'status' | 'alert' | 'note'>> = {
  loading: 'status',
  error: 'alert',
  empty: 'note',
};

const TITLES: Readonly<Record<StatusTone, string>> = {
  loading: 'Generating task',
  error: 'Something needs attention',
  empty: 'No task yet',
};
</script>

<template>
  <div class="status" :class="['status', `status--${props.tone}`]" :role="ROLES[props.tone]">
    <p class="status-title">{{ TITLES[props.tone] }}</p>
    <p class="status-message">{{ props.message }}</p>
  </div>
</template>

<style scoped>
.status {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  padding: var(--space-4) var(--space-5);
  border: 1px dashed var(--color-border-strong);
  border-radius: var(--radius-md);
  background-color: var(--color-surface);
}

.status--loading {
  border-style: solid;
  border-color: var(--color-primary);
  background-color: var(--color-primary-soft);
}

.status--error {
  border-style: solid;
  border-color: var(--color-error);
  background-color: var(--color-error-soft);
}

.status-title {
  font-size: var(--text-base);
  font-weight: 700;
}

.status-message {
  color: var(--color-text-muted);
  font-size: var(--text-sm);
}

.status--error .status-title,
.status--error .status-message {
  color: var(--color-error);
}

.status--loading .status-title,
.status--loading .status-message {
  color: var(--color-primary-text);
}
</style>
