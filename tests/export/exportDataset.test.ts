import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createTaskPackage } from '../../src/engine';
import {
  buildDataset,
  buildResultsExport,
  downloadJson,
  exportDataset,
  exportResults,
} from '../../src/export/exportDataset';
import { makeRun } from '../helpers/runs';

const task = createTaskPackage({ difficulty: 'easy', seed: 2024 });
const tasks = [task];
const timestamp = '2026-05-01T12:00:00.000Z';

describe('buildDataset', () => {
  it('serialises the task id, seed, difficulty, question, answer, reasoning and SVG', () => {
    const dataset = buildDataset(tasks, timestamp);

    expect(dataset.generatedAt).toBe(timestamp);
    expect(dataset.taskCount).toBe(1);
    expect(dataset.tasks[0]).toEqual({
      id: task.id,
      seed: 2024,
      difficulty: 'easy',
      question: task.question.prompt,
      verifiedAnswer: task.answer.value,
      reasoning: task.answer.reasoning,
      chartSvg: task.image,
    });
  });

  it('survives a JSON round trip', () => {
    const parsed: unknown = JSON.parse(JSON.stringify(buildDataset(tasks, timestamp)));
    const record = parsed as { tasks: { chartSvg: string }[] };

    expect(record.tasks[0]?.chartSvg.startsWith('<svg')).toBe(true);
  });
});

describe('buildResultsExport', () => {
  it('serialises the saved runs', () => {
    const run = makeRun({ id: 'run-1' });
    const results = buildResultsExport([run], timestamp);

    expect(results).toEqual({ exportedAt: timestamp, runCount: 1, runs: [run] });
  });
});

describe('downloadJson', () => {
  const createObjectURL = vi.fn<(blob: Blob) => string>(() => 'blob:chartsight');
  const revokeObjectURL = vi.fn<(url: string) => void>(() => undefined);
  let clickSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    createObjectURL.mockClear();
    revokeObjectURL.mockClear();

    Object.defineProperty(URL, 'createObjectURL', {
      value: createObjectURL,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      value: revokeObjectURL,
      configurable: true,
      writable: true,
    });
    clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('downloads the dataset as a JSON blob and revokes the URL', () => {
    exportDataset(tasks, new Date(timestamp));

    expect(createObjectURL).toHaveBeenCalledTimes(1);

    expect(createObjectURL.mock.calls[0]?.[0].type).toBe('application/json');
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:chartsight');
    expect(clickSpy).toHaveBeenCalledTimes(1);
  });

  it('downloads the saved runs', () => {
    exportResults([makeRun()], new Date(timestamp));

    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:chartsight');
  });

  it('writes the payload as JSON', () => {
    const payload = { taskCount: 0, tasks: [] };

    downloadJson('file.json', payload);

    expect(createObjectURL.mock.calls[0]?.[0]).toBeInstanceOf(Blob);
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:chartsight');
  });
});
