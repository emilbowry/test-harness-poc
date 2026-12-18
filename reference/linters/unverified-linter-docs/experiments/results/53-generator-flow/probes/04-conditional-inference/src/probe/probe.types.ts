type TId = "q0" | "q1";
type TCell<I extends TId> = [I];
type TFlow = <I extends TId>(...args: TCell<I>) => TCell<I>;
type TCellId<C extends TCell<TId>> = C extends TCell<infer I> ? I : never;
export type { TId, TCell, TFlow, TCellId };
