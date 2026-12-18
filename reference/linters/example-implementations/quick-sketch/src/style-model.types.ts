import type {
    IComputedSheetDeclarations,
} from "./style-model.interfaces";

type TStyleLength = "1rem" | "2rem";

type TStyleTime = "1s" | "2s";

type TSizedStyleArgs<L extends TStyleLength> = [L];

type TTimedStyleArgs<T extends TStyleTime> = [T];

type TFinishComputedStyle<L extends TStyleLength> = <T extends TStyleTime>(
    ...args: TTimedStyleArgs<T>
) => IComputedSheetDeclarations<L, T>;

type TMakeComputedStyle = <L extends TStyleLength>(
    ...args: TSizedStyleArgs<L>
) => TFinishComputedStyle<L>;

export type { TMakeComputedStyle };
