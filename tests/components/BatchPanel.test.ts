import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import BatchPanel from '../../src/components/BatchPanel.vue';

const baseProps = {
  status: 'idle',
  isRunning: false,
  total: 10,
  completed: 3,
  failed: 0,
  startSeed: 100,
} as const;

describe('BatchPanel', () => {
  it('renders labelled controls and a labelled progress element', () => {
    const wrapper = mount(BatchPanel, { props: baseProps });
    const progress = wrapper.get('#batch-progress');

    expect(wrapper.get('label[for="batch-count"]').text()).toBe('Tasks');
    expect(wrapper.get('label[for="batch-difficulty"]').text()).toBe('Difficulty');
    expect(wrapper.get('label[for="batch-progress"]').text()).toBe('Progress');
    expect(wrapper.findAll('#batch-count option')).toHaveLength(3);
    expect(wrapper.findAll('#batch-difficulty option')).toHaveLength(4);
    expect(progress.attributes('value')).toBe('3');
    expect(progress.attributes('max')).toBe('10');
    expect(wrapper.get('#batch-progress-text').text()).toBe('3 of 10 tasks evaluated, 0 failed');
  });

  it('starts a batch with the chosen size and difficulty', async () => {
    const wrapper = mount(BatchPanel, { props: baseProps });

    await wrapper.get('#batch-count').setValue('10');
    await wrapper.get('#batch-difficulty').setValue('hard');
    await wrapper.get('form').trigger('submit');

    expect(wrapper.emitted('start')?.[0]).toEqual([{ count: 10, difficulty: 'hard' }]);
  });

  it('disables Start while running and Cancel while idle', () => {
    const wrapper = mount(BatchPanel, { props: baseProps });

    expect(wrapper.get('.start').attributes('disabled')).toBeUndefined();
    expect(wrapper.get('.cancel').attributes('disabled')).toBeDefined();
  });

  it('requests a cancel while a batch is running', async () => {
    const wrapper = mount(BatchPanel, {
      props: { ...baseProps, status: 'running', isRunning: true, completed: 4, failed: 1 },
    });

    expect(wrapper.get('.start').attributes('disabled')).toBeDefined();
    expect(wrapper.get('#batch-progress-text').text()).toContain('1 failed');
    expect(wrapper.get('.outcome').text()).toContain('Running');

    await wrapper.get('.cancel').trigger('click');

    expect(wrapper.emitted('cancel')).toHaveLength(1);
  });

  it('marks a fully successful batch green with a Completed label', () => {
    const wrapper = mount(BatchPanel, {
      props: { ...baseProps, status: 'completed', completed: 10, failed: 0 },
    });
    const badge = wrapper.get('.outcome');

    expect(badge.classes()).toContain('outcome--success');
    expect(badge.text()).toContain('Completed');
    expect(badge.get('[aria-hidden="true"]').text()).toBe('✓');
    expect(wrapper.get('#batch-progress').classes()).toContain('bar--success');
    expect(wrapper.get('#batch-progress').attributes('data-tone')).toBe('success');
    expect(wrapper.get('#batch-progress-text').text()).toBe('10 of 10 tasks evaluated, 0 failed');
  });

  it('marks a partially failed batch amber with a warning label', () => {
    const wrapper = mount(BatchPanel, {
      props: { ...baseProps, status: 'completed', completed: 10, failed: 2 },
    });
    const badge = wrapper.get('.outcome');

    expect(badge.classes()).toContain('outcome--warning');
    expect(badge.text()).toContain('Completed with failures');
    expect(badge.get('[aria-hidden="true"]').text()).toBe('⚠');
    expect(wrapper.get('#batch-progress').classes()).toContain('bar--warning');
    expect(wrapper.get('#batch-progress-text').text()).toBe('10 of 10 tasks evaluated, 2 failed');
  });

  it('marks a fully failed batch red with an All failed label', () => {
    const wrapper = mount(BatchPanel, {
      props: { ...baseProps, status: 'completed', completed: 5, failed: 5 },
    });
    const badge = wrapper.get('.outcome');

    expect(badge.classes()).toContain('outcome--error');
    expect(badge.text()).toContain('All failed');
    expect(badge.get('[aria-hidden="true"]').text()).toBe('✗');
    expect(wrapper.get('#batch-progress').classes()).toContain('bar--error');
  });

  it('shows the seed range of the next batch', () => {
    const wrapper = mount(BatchPanel, { props: baseProps });

    expect(wrapper.get('.hint').text()).toContain('Seeds 100–104');
  });
});
