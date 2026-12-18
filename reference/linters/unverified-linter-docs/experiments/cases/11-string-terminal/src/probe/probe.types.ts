type TInput = [string];

type TStep = (...input: TInput) => string;

export type { TInput, TStep };
