import { afterEach, describe, expect, it, vi } from 'vitest';

import { useApiKey } from '../../src/composables/useApiKey';
import { createTaskPackage } from '../../src/engine';
import { buildDataset, buildResultsExport, serializeExport } from '../../src/export/exportDataset';

const SECRET = 'AIza-not-a-real-key-9999';

describe('useApiKey', () => {
  afterEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    vi.restoreAllMocks();
  });

  it('holds a trimmed key in a ref and reports it', () => {
    const { key, hasKey, status, setKey } = useApiKey();

    expect(key.value).toBe('');
    expect(hasKey.value).toBe(false);

    setKey(`  ${SECRET}  `);

    expect(key.value).toBe(SECRET);
    expect(hasKey.value).toBe(true);
    expect(status.value).toBe('Key saved for this browser tab only.');
  });

  it('ignores an empty key', () => {
    const { key, hasKey, status, setKey } = useApiKey();

    setKey('   ');

    expect(key.value).toBe('');
    expect(hasKey.value).toBe(false);
    expect(status.value).toBe('Enter a Gemini API key before saving.');
  });

  it('removes the key on request', () => {
    const { key, hasKey, status, setKey, clearKey } = useApiKey();

    setKey(SECRET);
    clearKey();

    expect(key.value).toBe('');
    expect(hasKey.value).toBe(false);
    expect(status.value).toBe('Key removed from this browser tab.');
  });

  it('never writes the key to localStorage or sessionStorage', () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    const { setKey, clearKey } = useApiKey();

    setKey(SECRET);
    clearKey();

    expect(setItem).not.toHaveBeenCalled();
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
    expect(localStorage.getItem(SECRET)).toBeNull();
    expect(sessionStorage.getItem(SECRET)).toBeNull();
  });

  it('keeps the key out of exported datasets and results', () => {
    const { setKey } = useApiKey();
    const task = createTaskPackage({ difficulty: 'easy', seed: 5 });
    const timestamp = '2026-06-01T00:00:00.000Z';

    setKey(SECRET);

    expect(serializeExport(buildDataset([task], timestamp))).not.toContain(SECRET);
    expect(serializeExport(buildResultsExport([], timestamp))).not.toContain(SECRET);
  });

  it('keeps the key out of the status text', () => {
    const { status, setKey, clearKey } = useApiKey();

    setKey(SECRET);
    expect(status.value).not.toContain(SECRET);

    clearKey();
    expect(status.value).not.toContain(SECRET);
  });
});
