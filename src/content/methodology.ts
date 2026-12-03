/** One explanatory block of the methodology section. */
export interface MethodologySection {
  /** Identifier used as the heading anchor. */
  readonly id: string;
  /** Heading of the block. */
  readonly heading: string;
  /** Short paragraphs explaining the block. */
  readonly body: readonly string[];
}

/** Title of the methodology section. */
export const METHODOLOGY_TITLE = 'Methodology';

/** One-line summary of the collapsible panel. */
export const METHODOLOGY_SUMMARY = 'How the tasks, answer keys and model scores work';

/** Plain-language explanation shown in the collapsible panel. */
export const METHODOLOGY_SECTIONS: readonly MethodologySection[] = [
  {
    id: 'methodology-purpose',
    heading: 'What this application does',
    body: [
      'ChartSight Task Factory builds reading exercises from business sales charts. Each task shows a bar chart of monthly sales per channel and asks one question about it, such as which channel sold most or how far apart two channels are.',
      'Reading a sales dashboard correctly matters because the answer feeds a decision: which channel to invest in, which one is falling behind, how large a gap is. A single misread bar becomes a wrong budget, a wrong target or a missed problem, and nobody notices because the chart looked convincing.',
    ],
  },
  {
    id: 'methodology-charts',
    heading: 'Why the synthetic charts are realistic',
    body: [
      'Every chart is generated, not copied, so the dataset can be reproduced from a seed and extended at will. The visual challenges mirror real dashboards.',
      'Easy charts have three clearly separated bars. Medium charts have five. Hard charts have eight bars whose values sit within a narrow range, so the differences are only a few pixels tall and must be judged rather than read off.',
      'Questions also demand arithmetic across bars: the difference between two channels, or the total across all channels. Those answers cannot be copied from a single bar.',
    ],
  },
  {
    id: 'methodology-answers',
    heading: 'How the answer key is verified',
    body: [
      'Reference answers are computed from the chart data the renderer used, never from the image and never from a model. The question selects bars, and a small deterministic function derives the value from those numbers.',
      'Because the chart data itself comes from a seeded generator, the same difficulty and seed always produce the same chart, the same question and the same answer. Anyone can regenerate a task and check the key independently.',
    ],
  },
  {
    id: 'methodology-vision',
    heading: 'Why every task needs vision',
    body: [
      'The question text names categories and the quantity being asked about, but it never contains a bar value. The numbers exist only in the chart image.',
      'A text-only model therefore has nothing to add up, compare or guess from. It has to look at the bars to answer, which is exactly the capability these tasks measure.',
    ],
  },
  {
    id: 'methodology-scoring',
    heading: 'How the model is scored, and the limits',
    body: [
      'The model receives the chart image and the question, and must reply with one number. Its answer is compared with the verified answer: a difference of at most 0.01 counts as correct, which forgives harmless rounding without accepting a genuinely different reading.',
      'A failure means the request failed, the reply was not a usable number, or the number was further from the key than 0.01. Failed requests are reported separately and are not stored as graded runs.',
      'The score measures one model on one chart family. It says nothing about a model on other chart types, other units or tables of numbers.',
    ],
  },
];
