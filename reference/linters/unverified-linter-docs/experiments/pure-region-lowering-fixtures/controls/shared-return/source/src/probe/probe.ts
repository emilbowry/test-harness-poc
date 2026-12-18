type TCell = [number];
type TPair = [TCell, TCell];
type TProbe = (...args: TCell) => TPair;
const probe: TProbe = (...args) => { const cell: TCell = [args[0]]; cell[0] += 1; return [cell, cell]; };
export { probe };
