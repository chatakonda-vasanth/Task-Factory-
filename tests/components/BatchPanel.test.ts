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
    expect(wrapper.get('#batch-progress-text').text()).toBe('3 of 10 tasks evaluated');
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

    await wrapper.get('.cancel').trigger('click');

    expect(wrapper.emitted('cancel')).toHaveLength(1);
  });

  it('shows the seed range of the next batch', () => {
    const wrapper = mount(BatchPanel, { props: baseProps });

    expect(wrapper.get('.hint').text()).toContain('Seeds 100–104');
  });
});
