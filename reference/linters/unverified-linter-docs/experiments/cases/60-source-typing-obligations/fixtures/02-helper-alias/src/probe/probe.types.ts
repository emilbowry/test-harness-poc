type TZeroCell = [0];
type TNumberCell = [number];
type TWriteInput = [TNumberCell];
type TWrite = (...args: TWriteInput) => number;
type TProbe = (...args: TZeroCell) => 0;

export type { TZeroCell, TNumberCell, TWriteInput, TWrite, TProbe };
