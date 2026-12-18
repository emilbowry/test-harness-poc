type TCell = [number];
type TInput = [TCell];
type TProbe = (...args: TInput) => number;
const probe: TProbe = (...args) => { args[0][0] += 1; return args[0][0]; };
export { probe };
