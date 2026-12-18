import type { IStyle } from "./style.interfaces";

type TStyleCell<L extends string> = [L];

type TStyleFactory = <L extends string>(...args: TStyleCell<L>) => IStyle<L>;

export type { TStyleCell, TStyleFactory };
