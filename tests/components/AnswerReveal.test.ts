import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import AnswerReveal from '../../src/components/AnswerReveal.vue';

const answer = {
  value: 80,
  unitLabel: 'units',
  text: 'North (80 units)',
  reasoning: 'North has the highest value among the 3 bars: 80 units.',
} as const;

const props = { answer, revealed: false } as const;

describe('AnswerReveal', () => {
  it('keeps the answer hidden and the toggle collapsed by default', () => {
    const wrapper = mount(AnswerReveal, { props });
    const toggle = wrapper.get('button');

    expect(toggle.text()).toBe('Reveal answer');
    expect(toggle.attributes('aria-expanded')).toBe('false');
    expect(toggle.attributes('aria-controls')).toBe('answer-body');
    expect(wrapper.get('#answer-body').attributes('style')).toContain('display: none');
  });

  it('toggles the visible answer and its reasoning', () => {
    const wrapper = mount(AnswerReveal, { props: { ...props, revealed: true } });

    expect(wrapper.get('button').text()).toBe('Hide answer');
    expect(wrapper.get('button').attributes('aria-expanded')).toBe('true');
    expect(wrapper.get('#answer-body').attributes('style') ?? '').not.toContain('display: none');
    expect(wrapper.get('.answer-value').text()).toBe(answer.text);
    expect(wrapper.get('.answer-reasoning').text()).toBe(answer.reasoning);
  });

  it('requests a toggle when the button is clicked', async () => {
    const wrapper = mount(AnswerReveal, { props });

    await wrapper.get('button').trigger('click');

    expect(wrapper.emitted('toggle')).toHaveLength(1);
  });
});
