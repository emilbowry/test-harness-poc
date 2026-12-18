type TCell = [number];
type TInput = [boolean];
type TProbe = (...args: TInput) => number;
const probe: TProbe = (...args) => { const cell: TCell = [0]; const chosen: number = args[0] ? (cell[0] = 1) : (cell[0] = 2); return cell[0]; };
export { probe };
