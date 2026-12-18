type TNumberVariant = ["number", number];
type TTextVariant = ["text", string];
type TCell = TNumberVariant | TTextVariant;
type TInput = [TCell, boolean];
type TProbe = (...args: TInput) => TCell;

export type { TNumberVariant, TTextVariant, TCell, TInput, TProbe };
