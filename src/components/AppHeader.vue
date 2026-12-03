<template>
  <header class="site-header">
    <div class="container header-inner">
      <a class="skip-link" href="#main-content">Skip to content</a>
      <div class="brand">
        <span class="brand-mark" aria-hidden="true">CS</span>
        <div class="brand-text">
          <h1 class="brand-name">ChartSight Task Factory</h1>
          <p class="brand-tagline">
            Deterministic chart-reading tasks for evaluating multimodal models
          </p>
        </div>
      </div>
    </div>
  </header>
</template>

<style scoped>
.site-header {
  border-bottom: 1px solid var(--color-border);
  background-color: var(--color-surface);
}

.header-inner {
  padding-block: var(--space-4);
}

.brand {
  display: flex;
  align-items: center;
  gap: var(--space-3);
}

.brand-mark {
  display: grid;
  place-items: center;
  width: var(--control-height);
  height: var(--control-height);
  border-radius: var(--radius-md);
  background-image: linear-gradient(135deg, var(--color-primary), var(--color-primary-strong));
  color: var(--color-on-primary);
  font-size: var(--text-sm);
  font-weight: 700;
  letter-spacing: 0.08em;
}

.brand-text {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
}

.brand-name {
  font-size: var(--text-xl);
  line-height: var(--leading-tight);
  letter-spacing: -0.02em;
}

.brand-tagline {
  color: var(--color-text-muted);
  font-size: var(--text-sm);
}

@media (min-width: 768px) {
  .brand-name {
    font-size: var(--text-2xl);
  }
}
</style>
