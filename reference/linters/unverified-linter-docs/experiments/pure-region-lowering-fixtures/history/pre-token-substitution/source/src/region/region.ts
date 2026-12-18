type TInput = [string, boolean];
type TCell = [boolean];
type TProbe = (...args: TInput) => boolean;
const probe: TProbe = (...args) => { const text: string = args[0]; const cell: TCell = [false]; if (args[1]) { cell[0] = text === "v0"; } return cell[0]; };
export { probe };
