type TInput = [number];
type TThing = (...args: TInput) => TInput;
const marker = 1;

export { marker };
export type { TThing };
