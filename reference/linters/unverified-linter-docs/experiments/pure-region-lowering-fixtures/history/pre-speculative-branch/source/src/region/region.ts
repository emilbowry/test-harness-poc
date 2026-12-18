type TInput = [number, boolean];
type TCell = [number];
type TProbe = (...args: TInput) => number;
const probe: TProbe = (...args) => { const cell: TCell = [0]; if (args[1]) { cell[0] = Math.max(0, args[0]); } return cell[0]; };
export { probe };
