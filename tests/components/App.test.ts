import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import App from '../../src/App.vue';

describe('App', () => {
  it('renders the semantic landmarks, one h1 and a polite live region', () => {
    const wrapper = mount(App);

    expect(wrapper.find('header').exists()).toBe(true);
    expect(wrapper.find('main#main-content').exists()).toBe(true);
    expect(wrapper.find('footer').exists()).toBe(true);
    expect(wrapper.findAll('h1')).toHaveLength(1);
    expect(wrapper.find('[aria-live="polite"]').exists()).toBe(true);
  });

  it('renders the methodology as a collapsed details section', () => {
    const wrapper = mount(App);
    const methodology = wrapper.get('details');

    expect(methodology.attributes('open')).toBeUndefined();
    expect(wrapper.find('h2#methodology-heading').text()).toBe('Methodology');
    expect(methodology.findAll('h3')).toHaveLength(5);
  });

  it('starts with an empty state instead of a generated task', () => {
    const wrapper = mount(App);

    expect(wrapper.text()).toContain('No task yet');
    expect(wrapper.find('img').exists()).toBe(false);
  });

  it('generates a task, then reveals and hides the verified answer', async () => {
    const wrapper = mount(App);

    await wrapper.get('form').trigger('submit');

    expect(wrapper.find('img').exists()).toBe(true);
    expect(wrapper.get('.badge').text()).toBe('Easy');

    const toggle = wrapper.get('button[aria-controls="answer-body"]');
    const answerBody = wrapper.get('#answer-body');

    expect(answerBody.attributes('style')).toContain('display: none');
    expect(toggle.attributes('aria-expanded')).toBe('false');

    await toggle.trigger('click');

    expect(toggle.attributes('aria-expanded')).toBe('true');
    expect(answerBody.attributes('style') ?? '').not.toContain('display: none');
    expect(wrapper.get('.answer-value').text().length).toBeGreaterThan(0);

    await toggle.trigger('click');

    expect(answerBody.attributes('style')).toContain('display: none');
  });

  it('reports an invalid seed and keeps the results empty', async () => {
    const wrapper = mount(App);

    await wrapper.get('#seed').setValue('not a number');
    await wrapper.get('form').trigger('submit');

    expect(wrapper.get('#seed').attributes('aria-invalid')).toBe('true');
    expect(wrapper.get('#seed').attributes('aria-describedby')).toContain('seed-error');
    expect(wrapper.get('#seed-error').text()).toContain('whole number');
    expect(wrapper.find('img').exists()).toBe(false);
    expect(wrapper.get('[aria-live="polite"]').text()).toContain('Task not generated');
  });

  it('repaints the same chart for the same seed and difficulty', async () => {
    const wrapper = mount(App);

    await wrapper.get('form').trigger('submit');
    const firstTask = wrapper.get('.meta').text();

    await wrapper.get('#seed').setValue('777');
    await wrapper.get('form').trigger('submit');
    await wrapper.get('#seed').setValue('2024');
    await wrapper.get('form').trigger('submit');

    expect(wrapper.get('.meta').text()).toBe(firstTask);
  });
});
