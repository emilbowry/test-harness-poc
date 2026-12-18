import type {
    TFragmentCell,
} from "../metadata-line/metadata-line.types";
import type { IDivEvent } from "../react/react.interfaces";
import type { TDivCell } from "../react/react.types";
import type { TStyleCell } from "../style/style.types";
import type { IContext, ISetActive } from "../tab-bar/tab-bar.interfaces";
import type { TIndex } from "../tab-bar/tab-bar.types";

type TWalkOff = -1;

type TLiftCss<C extends string> =
    `.${C}{position:relative;z-index:101;background:rgb(var(--bg))}`;

type TLiftOf = <C extends string>(...cell: TStyleCell<C>) => TLiftCss<C>;

type TStepPick<S extends number> = [boolean, S, S];

type TPickStep = <S extends number>(...args: TStepPick<S>) => S;

type TStrideContext = IContext<TFragmentCell<string>>;

type TStrideDeps = [ISetActive<number>, TIndex, boolean];

type TStrideResult<E extends IDivEvent> = [TStrideDeps, E];

type TMakeStride = (
    ...deps: TStrideDeps
) => <E extends IDivEvent>(...event: TDivCell<E>) => TStrideResult<E>;

export type {
    TLiftCss,
    TLiftOf,
    TMakeStride,
    TPickStep,
    TStepPick,
    TStrideContext,
    TStrideDeps,
    TStrideResult,
    TWalkOff,
};
