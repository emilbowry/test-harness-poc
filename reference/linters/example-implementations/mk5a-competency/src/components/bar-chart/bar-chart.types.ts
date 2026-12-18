import type { IStyle } from "../style/style.interfaces";

type TGrowCell<L extends string> = [number, L];

type TGrowOf = <L extends string>(...args: TGrowCell<L>) => IStyle<L>;

export type { TGrowCell, TGrowOf };
