import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import ChartCard from '../../src/components/ChartCard.vue';

const props = {
  svg: '<svg xmlns="http://www.w3.org/2000/svg"><rect width="10" height="10" /></svg>',
  title: 'Monthly sales by channel',
  description: 'Bar chart of monthly sales across three sales channels.',
} as const;

describe('ChartCard', () => {
  it('renders the chart as an image with the description as alt text', () => {
    const wrapper = mount(ChartCard, { props });
    const image = wrapper.get('img');

    expect(image.attributes('alt')).toBe(props.description);
    expect(image.attributes('width')).toBe('720');
    expect(image.attributes('height')).toBe('420');
  });

  it('inlines the SVG through a data URI instead of markup', () => {
    const wrapper = mount(ChartCard, { props });
    const source = wrapper.get('img').attributes('src') ?? '';

    expect(source.startsWith('data:image/svg+xml;charset=utf-8,')).toBe(true);
    expect(decodeURIComponent(source.split(',')[1] ?? '')).toBe(props.svg);
    expect(wrapper.html()).not.toContain('<rect');
  });

  it('shows the chart title as a level-two heading', () => {
    const wrapper = mount(ChartCard, { props });

    expect(wrapper.get('h2').text()).toBe(props.title);
  });
});
