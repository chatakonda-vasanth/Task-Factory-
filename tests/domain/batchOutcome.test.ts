import { describe, expect, it } from 'vitest';

import { batchOutcome, formatBatchProgress } from '../../src/domain/batchOutcome';

describe('batchOutcome', () => {
  it('stays neutral while a batch is running, idle or cancelled', () => {
    expect(batchOutcome({ status: 'running', completed: 2, failed: 2 })).toEqual({
      tone: 'neutral',
      label: 'Running',
      icon: '⏳',
    });
    expect(batchOutcome({ status: 'idle', completed: 0, failed: 0 }).tone).toBe('neutral');
    expect(batchOutcome({ status: 'cancelled', completed: 3, failed: 3 })).toEqual({
      tone: 'neutral',
      label: 'Cancelled',
      icon: '○',
    });
  });

  it('is green only when every task succeeded', () => {
    expect(batchOutcome({ status: 'completed', completed: 10, failed: 0 })).toEqual({
      tone: 'success',
      label: 'Completed',
      icon: '✓',
    });
  });

  it('is amber when some tasks failed', () => {
    expect(batchOutcome({ status: 'completed', completed: 10, failed: 3 })).toEqual({
      tone: 'warning',
      label: 'Completed with failures',
      icon: '⚠',
    });
  });

  it('is red when every attempted task failed', () => {
    expect(batchOutcome({ status: 'completed', completed: 4, failed: 4 })).toEqual({
      tone: 'error',
      label: 'All failed',
      icon: '✗',
    });
  });

  it('stays neutral for an empty finished batch', () => {
    expect(batchOutcome({ status: 'completed', completed: 0, failed: 0 }).tone).toBe('neutral');
  });
});

describe('formatBatchProgress', () => {
  it('always states the evaluated and failed counts', () => {
    expect(formatBatchProgress(3, 10, 0)).toBe('3 of 10 tasks evaluated, 0 failed');
    expect(formatBatchProgress(10, 10, 2)).toBe('10 of 10 tasks evaluated, 2 failed');
  });
});
