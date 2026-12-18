type TCell = [number];
type TProbe = (...args: TCell) => number;
const probe: TProbe = (...args) => { const cell: TCell = [args[0]]; cell[0] += (cell[0] = 2); return cell[0]; };
export { probe };
