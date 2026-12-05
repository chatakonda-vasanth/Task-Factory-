import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import ApiKeyPanel from '../../src/components/ApiKeyPanel.vue';

const baseProps = { hasKey: false, status: '' };

describe('ApiKeyPanel', () => {
  it('explains where the key goes and links the input to its label', () => {
    const wrapper = mount(ApiKeyPanel, { props: baseProps });
    const input = wrapper.get('#gemini-key');

    expect(wrapper.get('h3').text()).toBe('Use your own Gemini key');
    expect(wrapper.get('.explanation').text()).toContain('stays in this browser tab');
    expect(wrapper.get('.explanation').text()).toContain('Google AI Studio');
    expect(wrapper.get('label[for="gemini-key"]').text()).toBe('Gemini API key');
    expect(input.attributes('type')).toBe('password');
    expect(input.attributes('autocomplete')).toBe('off');
    expect(input.attributes('aria-describedby')).toBe('gemini-key-hint gemini-key-status');
    expect(wrapper.get('#gemini-key-hint').text()).toContain('never written to storage');
  });

  it('announces status text through a polite live region', () => {
    const wrapper = mount(ApiKeyPanel, {
      props: { hasKey: true, status: 'Key saved for this browser tab only.' },
    });
    const status = wrapper.get('#gemini-key-status');

    expect(status.attributes('role')).toBe('status');
    expect(status.attributes('aria-live')).toBe('polite');
    expect(status.text()).toBe('Key saved for this browser tab only.');
  });

  it('emits the typed key on save and clears the field', async () => {
    const wrapper = mount(ApiKeyPanel, { props: baseProps });

    await wrapper.get('#gemini-key').setValue('  secret-key  ');
    await wrapper.get('form').trigger('submit');

    expect(wrapper.emitted('save')?.[0]).toEqual(['  secret-key  ']);
    expect((wrapper.get('#gemini-key').element as HTMLInputElement).value).toBe('');
  });

  it('offers Save and Remove buttons and disables Remove without a key', () => {
    const wrapper = mount(ApiKeyPanel, { props: baseProps });

    expect(wrapper.get('.primary').attributes('type')).toBe('submit');
    expect(wrapper.get('.primary').text()).toBe('Save key');
    expect(wrapper.get('.secondary').attributes('disabled')).toBeDefined();

    const withKey = mount(ApiKeyPanel, { props: { hasKey: true, status: '' } });

    expect(withKey.get('.secondary').attributes('disabled')).toBeUndefined();
  });

  it('emits remove without emitting save', async () => {
    const wrapper = mount(ApiKeyPanel, { props: { hasKey: true, status: '' } });

    await wrapper.get('.secondary').trigger('click');

    expect(wrapper.emitted('remove')).toHaveLength(1);
    expect(wrapper.emitted('save')).toBeUndefined();
  });

  it('types the key into a masked field and never into page text', async () => {
    const wrapper = mount(ApiKeyPanel, { props: baseProps });

    await wrapper.get('#gemini-key').setValue('secret-key');

    expect(wrapper.get('#gemini-key').attributes('type')).toBe('password');
    expect(wrapper.text()).not.toContain('secret-key');
  });
});
