type TCall = () => number;
type TInput = [TCall];
type TProbe = (...args: TInput) => number;
const probe: TProbe = (...args) => args[0]();
export { probe };
