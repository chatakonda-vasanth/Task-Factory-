import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import QuestionPanel from '../../src/components/QuestionPanel.vue';

const props = {
  question: {
    kind: 'tallest',
    prompt: 'How many units did the best-selling sales channel sell?',
    bars: [
      { label: 'North', value: 80 },
      { label: 'South', value: 42 },
    ],
    unitLabel: 'units',
  },
  difficulty: 'hard',
  seed: 2024,
  taskId: 'chartsight-hard-2024-tallest',
} as const;

describe('QuestionPanel', () => {
  it('renders the question prompt under a labelled heading', () => {
    const wrapper = mount(QuestionPanel, { props });

    expect(wrapper.get('h2').text()).toBe('Question');
    expect(wrapper.get('.prompt').text()).toBe(props.question.prompt);
    expect(wrapper.get('section').attributes('aria-labelledby')).toBe('question-heading');
  });

  it('shows the difficulty badge and the reproducible metadata', () => {
    const wrapper = mount(QuestionPanel, { props });

    expect(wrapper.get('.badge').text()).toBe('Hard');
    expect(wrapper.text()).toContain('2024');
    expect(wrapper.get('code').text()).toBe(props.taskId);
  });
});
