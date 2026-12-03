export { computeAnswer } from './answers';
export { generateChartData } from './chartData';
export {
  ChartSightError,
  InvalidChartSpecError,
  InvalidInputError,
  InvalidQuestionError,
} from './errors';
export { generateQuestion } from './questions';
export { createSeededRandom, type SeededRandom } from './random';
export { renderChartSvg } from './renderSvg';
export { createTaskPackage } from './taskFactory';
export { DIFFICULTIES, isDifficulty } from './types';
export type {
  Answer,
  ChartSpec,
  CreateTaskOptions,
  DataPoint,
  Difficulty,
  Question,
  QuestionKind,
  TaskPackage,
} from './types';
