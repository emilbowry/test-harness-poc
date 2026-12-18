type TCell = [number];
type TProbe = (...args: TCell) => boolean;
const probe: TProbe = (...args) => { const cell: TCell = [args[0]]; const other: TCell = [args[0]]; return cell === other; };
export { probe };
