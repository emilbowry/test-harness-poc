type TCell = [number];
type TCall = (...args: []) => number;
type TProbe = (...args: TCell) => TCall;
const probe: TProbe = (...args) => { const cell: TCell = [args[0]]; return (...empty) => cell[0]; };
export { probe };
