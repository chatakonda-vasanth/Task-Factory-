<script setup lang="ts">
import {
  METHODOLOGY_SECTIONS,
  METHODOLOGY_SUMMARY,
  METHODOLOGY_TITLE,
} from '../content/methodology';
</script>

<template>
  <section class="methodology" aria-labelledby="methodology-heading">
    <h2 id="methodology-heading" class="section-title">{{ METHODOLOGY_TITLE }}</h2>

    <details class="card details">
      <summary class="summary">
        <span class="summary-label">{{ METHODOLOGY_SUMMARY }}</span>
        <span class="summary-hint">Expand to read the five short sections</span>
      </summary>

      <div class="sections">
        <article
          v-for="section in METHODOLOGY_SECTIONS"
          :key="section.id"
          class="section"
          :aria-labelledby="section.id"
        >
          <h3 :id="section.id" class="section-heading">{{ section.heading }}</h3>
          <p v-for="paragraph in section.body" :key="paragraph" class="paragraph">
            {{ paragraph }}
          </p>
        </article>
      </div>
    </details>
  </section>
</template>

<style scoped>
.methodology {
  display: grid;
  gap: var(--space-4);
  margin-top: var(--space-7);
}

.section-title {
  font-size: var(--text-xl);
  line-height: var(--leading-tight);
  letter-spacing: -0.01em;
}

.details {
  padding: 0;
}

.summary {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-1) var(--space-3);
  min-height: var(--control-height);
  padding: var(--space-3) var(--space-5);
  border-radius: var(--radius-md);
  cursor: pointer;
  list-style-position: inside;
}

.summary:hover {
  background-color: var(--color-surface-muted);
}

.summary:focus-visible {
  outline: 3px solid var(--color-primary);
  outline-offset: 2px;
}

.summary-label {
  font-size: var(--text-base);
  font-weight: 700;
}

.summary-hint {
  color: var(--color-text-muted);
  font-size: var(--text-sm);
}

.sections {
  display: grid;
  gap: var(--space-4);
  padding: var(--space-2) var(--space-5) var(--space-5);
}

.section {
  display: grid;
  gap: var(--space-2);
  padding-top: var(--space-4);
  border-top: 1px solid var(--color-border);
}

.section-heading {
  font-size: var(--text-lg);
  line-height: var(--leading-tight);
}

.paragraph {
  color: var(--color-text);
  font-size: var(--text-sm);
  max-width: 72ch;
}

@media (min-width: 768px) {
  .sections {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-5);
  }

  .section:first-child {
    grid-column: 1 / -1;
  }
}
</style>
