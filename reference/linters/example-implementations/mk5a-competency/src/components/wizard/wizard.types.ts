import type { ISetFlags } from "../popover-select/popover-select.interfaces";
import type { TFlags } from "../popover-select/popover-select.types";
import type { IClickEvent } from "../react/react.interfaces";
import type { TClickCell } from "../react/react.types";
import type { TRingSmPx } from "../spinner/spinner.types";
import type { IStyle } from "../style/style.interfaces";
import type { ISetActive } from "../tab-bar/tab-bar.interfaces";
import type { TIndex, TSelectArgs } from "../tab-bar/tab-bar.types";

type TNextLabel = "Next";

type TDiscSize = "1.75rem";

type TLinkTop = `calc((${TDiscSize} - ${TRingSmPx}) / 2)`;

type TLinkStart = `calc(-50% + ${TDiscSize} / 2 + ${TRingSmPx})`;

type TLinkEnd = `calc(50% + ${TDiscSize} / 2 + ${TRingSmPx})`;

type TFutureOpacity = 0.55;

type TDiscCell<S extends IStyle<string>> = [boolean, S, S];

type TPickDisc = <S extends IStyle<string>>(...args: TDiscCell<S>) => S;

type TStepResult<E extends IClickEvent> = [TSelectArgs<number>, E];

type TMakeStep = (
    ...deps: TSelectArgs<number>
) => <E extends IClickEvent>(...event: TClickCell<E>) => TStepResult<E>;

type TAdvanceArgs<S extends TFlags> = [
    ISetFlags<S>,
    S,
    ISetActive<number>,
    TIndex,
];

type TAdvanceResult<S extends TFlags, E extends IClickEvent> = [
    TAdvanceArgs<S>,
    E,
];

type TMakeAdvance = <S extends TFlags>(
    ...deps: TAdvanceArgs<S>
) => <E extends IClickEvent>(...event: TClickCell<E>) => TAdvanceResult<S, E>;

export type {
    TAdvanceArgs,
    TAdvanceResult,
    TDiscCell,
    TDiscSize,
    TFutureOpacity,
    TLinkEnd,
    TLinkStart,
    TLinkTop,
    TMakeAdvance,
    TMakeStep,
    TNextLabel,
    TPickDisc,
    TStepResult,
};
