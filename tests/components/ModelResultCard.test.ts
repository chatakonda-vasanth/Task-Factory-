import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import ModelResultCard from '../../src/components/ModelResultCard.vue';

const baseProps = { status: 'idle', grade: null, errorMessage: null, canEvaluate: true } as const;

describe('ModelResultCard', () => {
  it('offers the ask button and explains the idle state', () => {
    const wrapper = mount(ModelResultCard, { props: baseProps });
    const button = wrapper.get('button');

    expect(wrapper.get('h2').text()).toBe('Model check');
    expect(button.text()).toBe('Ask the AI model');
    expect(button.attributes('type')).toBe('button');
    expect(button.attributes('disabled')).toBeUndefined();
    expect(button.attributes('aria-describedby')).toBe('model-status');
    expect(wrapper.get('#model-status').attributes('role')).toBe('status');
    expect(wrapper.get('#model-status').text()).toContain('Send the chart and question');
    expect(wrapper.find('.verdict-badge').exists()).toBe(false);
  });

  it('disables the button while the model is being asked', () => {
    const wrapper = mount(ModelResultCard, {
      props: { ...baseProps, status: 'evaluating', canEvaluate: false },
    });

    expect(wrapper.get('button').attributes('disabled')).toBeDefined();
    expect(wrapper.get('button').attributes('aria-busy')).toBe('true');
    expect(wrapper.get('button').text()).toBe('Asking the model…');
    expect(wrapper.get('#model-status').text()).toContain('Asking the model');
  });

  it('shows a correct verdict with icon, text and both answers', () => {
    const wrapper = mount(ModelResultCard, {
      props: {
        ...baseProps,
        status: 'graded',
        grade: { correct: true, expected: 42, actual: 42 },
      },
    });
    const badge = wrapper.get('.verdict-badge');
    const values = wrapper.findAll('.answer-value').map((node) => node.text());

    expect(badge.classes()).toContain('verdict-badge--correct');
    expect(badge.get('[aria-hidden="true"]').text()).toBe('✓');
    expect(badge.text()).toContain('Correct');
    expect(wrapper.findAll('dt').map((node) => node.text())).toEqual([
      'Model answer',
      'Expected answer',
    ]);
    expect(values).toEqual(['42', '42']);
  });

  it('shows an incorrect verdict and marks a non-numeric answer', () => {
    const wrapper = mount(ModelResultCard, {
      props: {
        ...baseProps,
        status: 'graded',
        grade: { correct: false, expected: 42, actual: null },
      },
    });
    const badge = wrapper.get('.verdict-badge');

    expect(badge.classes()).toContain('verdict-badge--incorrect');
    expect(badge.get('[aria-hidden="true"]').text()).toBe('✗');
    expect(badge.text()).toContain('Incorrect');
    expect(wrapper.findAll('.answer-value')[0]?.text()).toBe('not a number');
  });

  it('surfaces a failure through an alert region', () => {
    const wrapper = mount(ModelResultCard, {
      props: {
        ...baseProps,
        status: 'error',
        errorMessage: 'The evaluation service could not be reached.',
      },
    });

    expect(wrapper.get('[role="alert"]').text()).toContain(
      'The evaluation service could not be reached.',
    );
    expect(wrapper.find('.verdict-badge').exists()).toBe(false);
  });

  it('requests an evaluation when the button is clicked', async () => {
    const wrapper = mount(ModelResultCard, { props: baseProps });

    await wrapper.get('button').trigger('click');

    expect(wrapper.emitted('evaluate')).toHaveLength(1);
  });
});
