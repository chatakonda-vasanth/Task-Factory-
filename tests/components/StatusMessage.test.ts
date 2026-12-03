import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import StatusMessage from '../../src/components/StatusMessage.vue';

describe('StatusMessage', () => {
  it('announces loading with a status role', () => {
    const wrapper = mount(StatusMessage, { props: { tone: 'loading', message: 'Working…' } });

    expect(wrapper.get('[role="status"]').text()).toContain('Working…');
    expect(wrapper.get('.status-title').text()).toBe('Generating task');
  });

  it('announces errors with an alert role', () => {
    const wrapper = mount(StatusMessage, { props: { tone: 'error', message: 'Bad seed' } });

    expect(wrapper.get('[role="alert"]').text()).toContain('Bad seed');
    expect(wrapper.get('.status-title').text()).toBe('Something needs attention');
  });

  it('explains the empty state', () => {
    const wrapper = mount(StatusMessage, { props: { tone: 'empty', message: 'Nothing here' } });

    expect(wrapper.get('.status-title').text()).toBe('No task yet');
    expect(wrapper.get('.status-message').text()).toBe('Nothing here');
  });
});
