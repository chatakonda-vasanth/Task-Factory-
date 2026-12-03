import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import ExportPanel from '../../src/components/ExportPanel.vue';

describe('ExportPanel', () => {
  it('shows both counts and disables export when there is nothing to download', () => {
    const wrapper = mount(ExportPanel, { props: { taskCount: 0, runCount: 0 } });
    const buttons = wrapper.findAll('button');

    expect(wrapper.text()).toContain('Tasks generated this session:');
    expect(buttons).toHaveLength(2);
    expect(buttons[0]?.attributes('disabled')).toBeDefined();
    expect(buttons[1]?.attributes('disabled')).toBeDefined();
  });

  it('requests both exports when data is available', async () => {
    const wrapper = mount(ExportPanel, { props: { taskCount: 3, runCount: 2 } });
    const [exportTasks, exportRuns] = wrapper.findAll('button');

    expect(exportTasks?.attributes('disabled')).toBeUndefined();

    await exportTasks?.trigger('click');
    await exportRuns?.trigger('click');

    expect(wrapper.emitted('exportDataset')).toHaveLength(1);
    expect(wrapper.emitted('exportResults')).toHaveLength(1);
  });
});
