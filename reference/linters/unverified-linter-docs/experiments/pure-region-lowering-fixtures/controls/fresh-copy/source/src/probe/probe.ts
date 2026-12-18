type TCell = [number];
type TProbe = (...args: TCell) => number;
const probe: TProbe = (...args) => { const cell: TCell = [args[0]]; const alias: TCell = [cell[0]]; alias[0] += 1; return cell[0]; };
export { probe };
