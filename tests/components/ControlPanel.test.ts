import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import ControlPanel from '../../src/components/ControlPanel.vue';

const baseProps = { difficulty: 'easy', seedInput: '2024', seedError: null } as const;

describe('ControlPanel', () => {
  it('renders a labelled select, a labelled seed field and a submit button', () => {
    const wrapper = mount(ControlPanel, { props: baseProps });

    expect(wrapper.get('label[for="difficulty"]').text()).toBe('Difficulty');
    expect(wrapper.get('label[for="seed"]').text()).toBe('Seed');
    expect(wrapper.findAll('#difficulty option')).toHaveLength(3);
    expect(wrapper.get('button[type="submit"]').text()).toBe('Generate task');
  });

  it('emits the chosen difficulty and seed text', async () => {
    const wrapper = mount(ControlPanel, { props: baseProps });

    await wrapper.get('#difficulty').setValue('hard');
    await wrapper.get('#seed').setValue('99');

    expect(wrapper.emitted('update:difficulty')?.[0]).toEqual(['hard']);
    expect(wrapper.emitted('update:seedInput')?.[0]).toEqual(['99']);
  });

  it('submits the form without a page reload', async () => {
    const wrapper = mount(ControlPanel, { props: baseProps });

    await wrapper.get('form').trigger('submit');

    expect(wrapper.emitted('generate')).toHaveLength(1);
  });

  it('links the seed error through aria-describedby and marks the field invalid', () => {
    const wrapper = mount(ControlPanel, {
      props: { ...baseProps, seedError: 'Seed must be a whole number.' },
    });

    const seed = wrapper.get('#seed');

    expect(seed.attributes('aria-invalid')).toBe('true');
    expect(seed.attributes('aria-describedby')).toBe('seed-hint seed-error');
    expect(wrapper.get('#seed-error').text()).toContain('Seed must be a whole number.');
  });

  it('only references the hint while the seed is valid', () => {
    const wrapper = mount(ControlPanel, { props: baseProps });

    expect(wrapper.get('#seed').attributes('aria-describedby')).toBe('seed-hint');
    expect(wrapper.get('#seed').attributes('aria-invalid')).toBe('false');
    expect(wrapper.find('#seed-error').exists()).toBe(false);
  });
});
