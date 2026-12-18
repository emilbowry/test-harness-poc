type TId = "q0" | "q1";
type TCell<I extends TId> = [I];
type TFlow = <I extends TId>(...args: TCell<I>) => TCell<I>;
export type { TId, TCell, TFlow };
