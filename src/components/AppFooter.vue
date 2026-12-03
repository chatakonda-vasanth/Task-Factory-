<template>
  <footer class="site-footer">
    <div class="container footer-inner">
      <p class="footer-text">
        ChartSight Task Factory — chart-reading benchmarks with exact, reproducible answers.
      </p>
      <p class="footer-note">Engine and UI share the same seed, so every task can be replayed.</p>
    </div>
  </footer>
</template>

<style scoped>
.site-footer {
  border-top: 1px solid var(--color-border);
  background-color: var(--color-surface);
}

.footer-inner {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  padding-block: var(--space-5);
}

.footer-text {
  font-size: var(--text-sm);
  font-weight: 600;
}

.footer-note {
  color: var(--color-text-muted);
  font-size: var(--text-xs);
}
</style>
