import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import AppHeader from '../../src/components/AppHeader.vue';

describe('AppHeader', () => {
  it('renders exactly one h1 naming the product', () => {
    const wrapper = mount(AppHeader);

    expect(wrapper.findAll('h1')).toHaveLength(1);
    expect(wrapper.get('h1').text()).toBe('ChartSight Task Factory');
  });

  it('offers a skip link that targets the main landmark', () => {
    const wrapper = mount(AppHeader);
    const skipLink = wrapper.get('a.skip-link');

    expect(skipLink.attributes('href')).toBe('#main-content');
    expect(skipLink.text()).toBe('Skip to content');
  });

  it('renders a header landmark and a tagline', () => {
    const wrapper = mount(AppHeader);

    expect(wrapper.find('header').exists()).toBe(true);
    expect(wrapper.text()).toContain('Deterministic chart-reading tasks');
  });
});
