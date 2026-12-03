import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import AppFooter from '../../src/components/AppFooter.vue';

describe('AppFooter', () => {
  it('renders a footer landmark with the product note', () => {
    const wrapper = mount(AppFooter);

    expect(wrapper.find('footer').exists()).toBe(true);
    expect(wrapper.text()).toContain('ChartSight Task Factory');
    expect(wrapper.text()).toContain('reproducible answers');
  });
});
