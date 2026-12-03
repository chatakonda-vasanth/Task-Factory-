/** Base class for every error raised by the ChartSight engine. */
export class ChartSightError extends Error {
  public constructor(message: string) {
    super(message);
    this.name = 'ChartSightError';
  }
}

/** Thrown when a public engine function receives an invalid argument. */
export class InvalidInputError extends ChartSightError {
  public constructor(message: string) {
    super(message);
    this.name = 'InvalidInputError';
  }
}

/** Thrown when a chart specification cannot be rendered or validated. */
export class InvalidChartSpecError extends ChartSightError {
  public constructor(message: string) {
    super(message);
    this.name = 'InvalidChartSpecError';
  }
}

/** Thrown when a question is malformed or cannot be answered. */
export class InvalidQuestionError extends ChartSightError {
  public constructor(message: string) {
    super(message);
    this.name = 'InvalidQuestionError';
  }
}
