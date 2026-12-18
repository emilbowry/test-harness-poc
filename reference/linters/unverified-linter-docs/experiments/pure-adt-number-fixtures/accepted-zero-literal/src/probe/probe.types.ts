type TZeroInput = [0];
type TNumberInput = [number];
type TZero = (...args: TZeroInput) => 0;
type TReciprocal = (...args: TZeroInput) => number;
type TUnary = (...args: TNumberInput) => number;

export type { TZero, TReciprocal, TUnary };
