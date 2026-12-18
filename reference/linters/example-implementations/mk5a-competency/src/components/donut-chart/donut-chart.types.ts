import type { IStyle } from "../style/style.interfaces";

type TDonutBox = "0 0 36 36";

type TDonutMid = 18;

type TDonutRadius = 12.15;

type TDonutFat = 11.7;

type TSliceCell<L extends string> = [number, number, number, L];

type TSliceOf = <L extends string>(...args: TSliceCell<L>) => IStyle<L>;

export type {
    TDonutBox,
    TDonutFat,
    TDonutMid,
    TDonutRadius,
    TSliceCell,
    TSliceOf,
};
