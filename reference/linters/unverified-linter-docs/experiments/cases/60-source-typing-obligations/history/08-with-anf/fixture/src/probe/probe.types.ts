type TNumberCell = [number];
type TNumberOrString = number | string;
type TNumberOrStringCell = [TNumberOrString];
type TProbe = (...args: TNumberCell) => number;

export type { TNumberCell, TNumberOrString, TNumberOrStringCell, TProbe };
