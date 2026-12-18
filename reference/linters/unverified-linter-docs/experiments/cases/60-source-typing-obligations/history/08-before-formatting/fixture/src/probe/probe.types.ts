type TNumberCell = [number];
type TNumberOrStringCell = [number | string];
type TProbe = (...args: TNumberCell) => number;

export type { TNumberCell, TNumberOrStringCell, TProbe };
