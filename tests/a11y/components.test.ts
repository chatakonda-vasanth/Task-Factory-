import { mount } from '@vue/test-utils';
import { describe, it } from 'vitest';

import App from '../../src/App.vue';
import ApiKeyPanel from '../../src/components/ApiKeyPanel.vue';
import BatchPanel from '../../src/components/BatchPanel.vue';
import ModelResultCard from '../../src/components/ModelResultCard.vue';
import ResultsDashboard from '../../src/components/ResultsDashboard.vue';
import { makeRun } from '../helpers/runs';
import { checkAccessible } from '../helpers/axe';

const batchProps = {
  status: 'idle',
  isRunning: false,
  total: 10,
  completed: 3,
  failed: 0,
  startSeed: 100,
} as const;

const modelProps = { status: 'idle', grade: null, errorMessage: null, canEvaluate: true } as const;

const runs = [
  makeRun({ id: 'newest', createdAt: '2026-01-02T00:00:00.000Z', seed: 2, correct: true }),
  makeRun({
    id: 'oldest',
    createdAt: '2026-01-01T00:00:00.000Z',
    seed: 1,
    correct: false,
    modelAnswer: null,
  }),
];

describe('accessibility', () => {
  it('App has no axe violations', async () => {
    await checkAccessible((attachTo) => mount(App, { attachTo }), { wrapInLandmark: false });
  });

  it('ResultsDashboard has no axe violations', async () => {
    await checkAccessible((attachTo) =>
      mount(ResultsDashboard, {
        props: { runs, isLoading: false, errorMessage: null },
        attachTo,
      }),
    );
  });

  it('ResultsDashboard empty state has no axe violations', async () => {
    await checkAccessible((attachTo) =>
      mount(ResultsDashboard, {
        props: { runs: [], isLoading: false, errorMessage: null },
        attachTo,
      }),
    );
  });

  it('BatchPanel has no axe violations', async () => {
    await checkAccessible((attachTo) => mount(BatchPanel, { props: batchProps, attachTo }));
  });

  it('BatchPanel outcome badges have no axe violations', async () => {
    for (const failed of [0, 2, 5]) {
      await checkAccessible((attachTo) =>
        mount(BatchPanel, {
          props: { ...batchProps, status: 'completed', completed: 5, failed },
          attachTo,
        }),
      );
    }
  });

  it('ApiKeyPanel has no axe violations', async () => {
    await checkAccessible((attachTo) =>
      mount(ApiKeyPanel, { props: { hasKey: false, status: '' }, attachTo }),
    );
    await checkAccessible((attachTo) =>
      mount(ApiKeyPanel, { props: { hasKey: true, status: 'Key saved.' }, attachTo }),
    );
  });

  it('ModelResultCard has no axe violations in every state', async () => {
    await checkAccessible((attachTo) => mount(ModelResultCard, { props: modelProps, attachTo }));
    await checkAccessible((attachTo) =>
      mount(ModelResultCard, {
        props: {
          ...modelProps,
          status: 'graded',
          grade: { correct: false, expected: 42, actual: 40 },
        },
        attachTo,
      }),
    );
    await checkAccessible((attachTo) =>
      mount(ModelResultCard, {
        props: { ...modelProps, status: 'error', errorMessage: 'The service failed.' },
        attachTo,
      }),
    );
  });
});
