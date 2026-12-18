type THostInput = [];
type THost = (...args: THostInput) => number;
type TInput = [THost];
type TFactory = (...args: TInput) => number;

export type { THostInput, THost, TInput, TFactory };
