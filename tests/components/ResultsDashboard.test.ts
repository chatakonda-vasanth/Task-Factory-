import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import ResultsDashboard from '../../src/components/ResultsDashboard.vue';
import { makeRun } from '../helpers/runs';

const runs = [
  makeRun({ id: 'newest', createdAt: '2026-01-03T00:00:00.000Z', seed: 3, correct: true }),
  makeRun({
    id: 'middle',
    createdAt: '2026-01-02T00:00:00.000Z',
    seed: 2,
    correct: false,
    modelAnswer: null,
    questionKind: 'sum',
  }),
  makeRun({
    id: 'oldest',
    createdAt: '2026-01-01T00:00:00.000Z',
    seed: 1,
    correct: true,
    difficulty: 'hard',
    questionKind: 'sum',
  }),
];

const baseProps = { runs, isLoading: false, errorMessage: null } as const;

describe('ResultsDashboard', () => {
  it('summarises the runs and shows both accuracies', () => {
    const wrapper = mount(ResultsDashboard, { props: baseProps });

    expect(wrapper.get('.summary').text()).toContain('Total runs');
    expect(wrapper.get('.summary').text()).toContain('3');
    expect(wrapper.get('.summary').text()).toContain('67%');
    expect(wrapper.get('.summary').text()).toContain('2 of 3 correct');
    expect(wrapper.text()).toContain('Accuracy by difficulty');
    expect(wrapper.text()).toContain('Accuracy by question kind');
  });

  it('renders CSS bars with percentages and counts', () => {
    const wrapper = mount(ResultsDashboard, { props: baseProps });
    const firstBar = wrapper.get('.bar-row');

    expect(wrapper.findAll('.bar-row')).toHaveLength(7);
    expect(firstBar.get('.bar-label').text()).toBe('Easy');
    expect(firstBar.get('.bar-value').text()).toContain('50%');
    expect(firstBar.get('.bar-value').text()).toContain('(1/2)');
    expect(wrapper.get('.bars').attributes('aria-hidden')).toBe('true');
  });

  it('exposes the same data in real tables', () => {
    const wrapper = mount(ResultsDashboard, { props: baseProps });
    const tables = wrapper.findAll('table');

    expect(tables).toHaveLength(2);
    expect(tables[0]?.get('caption').text()).toBe('Accuracy by difficulty');
    expect(tables[0]?.findAll('tbody tr')).toHaveLength(3);
    expect(tables[1]?.findAll('tbody tr')).toHaveLength(4);
    expect(tables[0]?.findAll('th[scope="row"]').map((cell) => cell.text())).toEqual([
      'Easy',
      'Medium',
      'Hard',
    ]);
  });

  it('lists runs newest first with a badge and both answers', () => {
    const wrapper = mount(ResultsDashboard, { props: baseProps });
    const items = wrapper.findAll('.history-item');

    expect(items).toHaveLength(3);
    expect(items[0]?.text()).toContain('Seed 3');
    expect(items[0]?.get('.verdict-badge').text()).toContain('Correct');
    expect(items[1]?.get('.verdict-badge').text()).toContain('Incorrect');
    expect(items[1]?.text()).toContain('not a number');
  });

  it('requests deletion of a single run', async () => {
    const wrapper = mount(ResultsDashboard, { props: baseProps });

    await wrapper.get('.delete').trigger('click');

    expect(wrapper.emitted('delete')?.[0]).toEqual(['newest']);
  });

  it('asks for confirmation before clearing every run', async () => {
    const wrapper = mount(ResultsDashboard, { props: baseProps });
    const clear = wrapper.get('.clear');

    expect(clear.text()).toBe('Clear all');

    await clear.trigger('click');

    expect(wrapper.emitted('clear')).toBeUndefined();
    expect(wrapper.get('.clear').text()).toBe('Confirm clear all');
    expect(wrapper.get('[role="status"]').text()).toContain('Press the button again');

    await wrapper.get('.clear').trigger('click');

    expect(wrapper.emitted('clear')).toHaveLength(1);
  });

  it('shows a helpful empty state', () => {
    const wrapper = mount(ResultsDashboard, { props: { ...baseProps, runs: [] } });

    expect(wrapper.text()).toContain('No runs yet');
    expect(wrapper.find('table').exists()).toBe(false);
  });

  it('explains unavailable storage', () => {
    const wrapper = mount(ResultsDashboard, {
      props: { ...baseProps, runs: [], errorMessage: 'Run history is unavailable.' },
    });

    expect(wrapper.get('[role="alert"]').text()).toContain('Run history is unavailable.');
  });
});
