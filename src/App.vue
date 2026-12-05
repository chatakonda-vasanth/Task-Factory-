<script setup lang="ts">
import { computed, ref } from 'vue';

import AnswerReveal from './components/AnswerReveal.vue';
import ApiKeyPanel from './components/ApiKeyPanel.vue';
import AppFooter from './components/AppFooter.vue';
import AppHeader from './components/AppHeader.vue';
import BatchPanel from './components/BatchPanel.vue';
import ChartCard from './components/ChartCard.vue';
import ControlPanel from './components/ControlPanel.vue';
import ExportPanel from './components/ExportPanel.vue';
import MethodologyPanel from './components/MethodologyPanel.vue';
import ModelResultCard from './components/ModelResultCard.vue';
import QuestionPanel from './components/QuestionPanel.vue';
import ResultsDashboard from './components/ResultsDashboard.vue';
import StatusMessage from './components/StatusMessage.vue';
import { useApiKey } from './composables/useApiKey';
import { useBatchEvaluation, type BatchDifficulty } from './composables/useBatchEvaluation';
import { useEvaluation } from './composables/useEvaluation';
import { useRunHistory } from './composables/useRunHistory';
import { useTaskFactory } from './composables/useTaskFactory';
import { exportDataset, exportResults } from './export/exportDataset';

const {
  difficulty,
  seedInput,
  task,
  isGenerating,
  errorMessage,
  seedError,
  isAnswerRevealed,
  announcement,
  dataset,
  startSeed,
  setDifficulty,
  setSeedInput,
  generateTask,
  revealAnswer,
} = useTaskFactory();

const history = useRunHistory();
const { key, hasKey, status: keyStatus, setKey, clearKey } = useApiKey();
const keyPanelOpen = ref(false);

const {
  runs,
  isLoading: isHistoryLoading,
  errorMessage: historyError,
  remove: removeRun,
  clearAll: clearHistory,
} = history;

const {
  status: evaluationStatus,
  grade,
  errorMessage: evaluationError,
  announcement: evaluationAnnouncement,
  routeUnavailable,
  canEvaluate,
  evaluate,
} = useEvaluation(task, {
  saveRun: history.record,
  options: () => ({ apiKey: key.value }),
});

const {
  status: batchStatus,
  total: batchTotal,
  completed: batchCompleted,
  failed: batchFailed,
  announcement: batchAnnouncement,
  isRunning: isBatchRunning,
  start: startBatch,
  cancel: cancelBatch,
} = useBatchEvaluation({
  saveRun: history.record,
  options: () => ({ apiKey: key.value }),
});

const showKeyPanel = computed(() => routeUnavailable.value || keyPanelOpen.value);

/** Opens or closes the user-key panel. */
function toggleKeyPanel(): void {
  keyPanelOpen.value = !keyPanelOpen.value;
}

/**
 * Starts a batch from the current seed.
 *
 * @param selection - Size and difficulty chosen in the batch panel.
 */
function handleStartBatch(selection: { count: number; difficulty: BatchDifficulty }): void {
  void startBatch({ ...selection, startSeed: startSeed.value });
}

/** Downloads every task generated in this session. */
function handleExportDataset(): void {
  exportDataset(dataset.value);
}

/** Downloads every saved run. */
function handleExportResults(): void {
  exportResults(runs.value);
}
</script>

<template>
  <AppHeader />

  <main id="main-content" class="container main">
    <p class="visually-hidden" aria-live="polite">{{ announcement }}</p>
    <p class="visually-hidden" aria-live="polite">{{ evaluationAnnouncement }}</p>
    <p class="visually-hidden" aria-live="polite">{{ batchAnnouncement }}</p>

    <div class="layout">
      <ControlPanel
        :difficulty="difficulty"
        :seed-input="seedInput"
        :seed-error="seedError"
        @update:difficulty="setDifficulty"
        @update:seed-input="setSeedInput"
        @generate="generateTask"
      />

      <section class="results" aria-label="Generated task">
        <StatusMessage
          v-if="isGenerating"
          tone="loading"
          message="Building a chart, question and verified answer…"
        />
        <StatusMessage v-else-if="errorMessage !== null" tone="error" :message="errorMessage" />
        <StatusMessage
          v-else-if="task === null"
          tone="empty"
          message="Pick a difficulty and seed, then generate a task to see the chart and question."
        />

        <template v-else>
          <ChartCard
            :svg="task.image"
            :title="task.chart.title"
            :description="task.chart.description"
          />
          <QuestionPanel
            :question="task.question"
            :difficulty="task.difficulty"
            :seed="task.seed"
            :task-id="task.id"
          />
          <AnswerReveal :answer="task.answer" :revealed="isAnswerRevealed" @toggle="revealAnswer" />
          <ModelResultCard
            :status="evaluationStatus"
            :grade="grade"
            :error-message="evaluationError"
            :can-evaluate="canEvaluate"
            @evaluate="evaluate"
          >
            <div class="key-mode">
              <p v-if="routeUnavailable" class="key-note">
                This deployment has no server-side model route. Add your own Gemini key to check the
                model from this browser.
              </p>
              <button
                type="button"
                class="own-key"
                :aria-expanded="showKeyPanel"
                aria-controls="custom-key-panel"
                @click="toggleKeyPanel"
              >
                {{ showKeyPanel ? 'Hide my own Gemini key' : 'Use my own Gemini key' }}
              </button>
              <div v-if="showKeyPanel" id="custom-key-panel">
                <ApiKeyPanel
                  :has-key="hasKey"
                  :status="keyStatus"
                  @save="setKey"
                  @remove="clearKey"
                />
              </div>
            </div>
          </ModelResultCard>
        </template>
      </section>
    </div>

    <div class="panels">
      <section class="panel" aria-labelledby="batch-heading">
        <h2 id="batch-heading" class="section-title">Batch evaluation</h2>
        <BatchPanel
          :status="batchStatus"
          :is-running="isBatchRunning"
          :total="batchTotal"
          :completed="batchCompleted"
          :failed="batchFailed"
          :start-seed="startSeed"
          @start="handleStartBatch"
          @cancel="cancelBatch"
        />
      </section>

      <section class="panel" aria-labelledby="dashboard-heading">
        <h2 id="dashboard-heading" class="section-title">Results dashboard</h2>
        <ResultsDashboard
          :runs="runs"
          :is-loading="isHistoryLoading"
          :error-message="historyError"
          @delete="removeRun"
          @clear="clearHistory"
        />
      </section>

      <section class="panel" aria-labelledby="export-heading">
        <h2 id="export-heading" class="section-title">Dataset export</h2>
        <ExportPanel
          :task-count="dataset.length"
          :run-count="runs.length"
          @export-dataset="handleExportDataset"
          @export-results="handleExportResults"
        />
      </section>
    </div>

    <MethodologyPanel />
  </main>

  <AppFooter />
</template>

<style scoped>
.main {
  flex: 1 0 auto;
  padding-block: var(--space-6) var(--space-7);
}

.layout {
  display: grid;
  gap: var(--space-5);
  align-items: start;
}

.results {
  display: grid;
  gap: var(--space-5);
}

.panels {
  display: grid;
  gap: var(--space-6);
  margin-top: var(--space-7);
}

.panel {
  display: grid;
  gap: var(--space-4);
}

.section-title {
  font-size: var(--text-xl);
  line-height: var(--leading-tight);
  letter-spacing: -0.01em;
}

.key-mode {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  padding-top: var(--space-3);
  border-top: 1px solid var(--color-border);
}

.key-note {
  padding: var(--space-2) var(--space-3);
  border-radius: var(--radius-sm);
  background-color: var(--color-warning-soft);
  color: var(--color-warning);
  font-size: var(--text-sm);
  font-weight: 500;
}

.own-key {
  align-self: flex-start;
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

.own-key:hover {
  border-color: var(--color-primary);
}

@media (min-width: 768px) {
  .layout {
    grid-template-columns: minmax(280px, 340px) 1fr;
  }
}
</style>
