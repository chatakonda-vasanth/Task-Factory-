import { describe, expect, it } from 'vitest';

import {
  METHODOLOGY_SECTIONS,
  METHODOLOGY_SUMMARY,
  METHODOLOGY_TITLE,
} from '../../src/content/methodology';

describe('methodology content', () => {
  it('explains the five required topics', () => {
    expect(METHODOLOGY_TITLE).toBe('Methodology');
    expect(METHODOLOGY_SUMMARY.length).toBeGreaterThan(0);
    expect(METHODOLOGY_SECTIONS.map((section) => section.heading)).toEqual([
      'What this application does',
      'Why the synthetic charts are realistic',
      'How the answer key is verified',
      'Why every task needs vision',
      'How the model is scored, and the limits',
    ]);
  });

  it('uses unique anchors and non-empty short paragraphs', () => {
    const ids = METHODOLOGY_SECTIONS.map((section) => section.id);

    expect(new Set(ids).size).toBe(ids.length);

    for (const section of METHODOLOGY_SECTIONS) {
      expect(section.body.length).toBeGreaterThan(0);

      for (const paragraph of section.body) {
        expect(paragraph.trim().length).toBeGreaterThan(0);
        expect(paragraph.length).toBeLessThan(500);
      }
    }
  });

  it('states the tolerance and what a failure means', () => {
    const scoring = METHODOLOGY_SECTIONS.find((section) => section.id === 'methodology-scoring');
    const text = scoring?.body.join(' ') ?? '';

    expect(text).toContain('0.01');
    expect(text).toContain('failure');
  });
});
