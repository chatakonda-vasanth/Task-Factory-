import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import MethodologyPanel from '../../src/components/MethodologyPanel.vue';
import {
  METHODOLOGY_SECTIONS,
  METHODOLOGY_SUMMARY,
  METHODOLOGY_TITLE,
} from '../../src/content/methodology';

describe('MethodologyPanel', () => {
  it('renders a collapsed details section with a summary', () => {
    const wrapper = mount(MethodologyPanel);
    const details = wrapper.get('details');

    expect(wrapper.get('section').attributes('aria-labelledby')).toBe('methodology-heading');
    expect(wrapper.get('h2').text()).toBe(METHODOLOGY_TITLE);
    expect(wrapper.get('h2').attributes('id')).toBe('methodology-heading');
    expect(details.attributes('open')).toBeUndefined();
    expect(wrapper.get('summary').text()).toContain(METHODOLOGY_SUMMARY);
  });

  it('renders one heading per methodology block', () => {
    const wrapper = mount(MethodologyPanel);
    const headings = wrapper.findAll('h3');

    expect(headings).toHaveLength(METHODOLOGY_SECTIONS.length);
    expect(headings.map((heading) => heading.text())).toEqual(
      METHODOLOGY_SECTIONS.map((section) => section.heading),
    );
    expect(headings.map((heading) => heading.attributes('id'))).toEqual(
      METHODOLOGY_SECTIONS.map((section) => section.id),
    );
  });

  it('renders every paragraph of the constants file', () => {
    const wrapper = mount(MethodologyPanel);
    const paragraphs = wrapper.findAll('.paragraph').map((node) => node.text());

    expect(paragraphs).toEqual(METHODOLOGY_SECTIONS.flatMap((section) => [...section.body]));
  });

  it('can be opened and closed', async () => {
    const wrapper = mount(MethodologyPanel, { attachTo: document.body });
    const details = wrapper.get('details');

    await wrapper.get('summary').trigger('click');

    expect(details.element.hasAttribute('open')).toBe(true);

    await wrapper.get('summary').trigger('click');

    expect(details.element.hasAttribute('open')).toBe(false);
    wrapper.unmount();
  });
});
