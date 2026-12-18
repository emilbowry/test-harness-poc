import type { ISetChecked } from "../checkbox/checkbox.interfaces";
import type { TToggle } from "../checkbox/checkbox.types";
import type { IClickEvent } from "../react/react.interfaces";
import type { TClickCell } from "../react/react.types";
import type { IContext } from "../tab-bar/tab-bar.interfaces";
import type { TIndex } from "../tab-bar/tab-bar.types";
import type { ISetFlags } from "./popover-select.interfaces";

type TEmpty = "";

type TPlaceholder = "Select…";

type TFilter = "Filter ";

type TAll = "(All)";

type TSelectAllLabel = "Select All";

type TFlags = Array<boolean>;

type TFlag = TFlags[number];

type TFlagCell = [TFlags, ISetFlags<TFlags>];

type TFlagContext = IContext<TFlagCell>;

type TFillArgs<S extends boolean> = [number, S];

type TFill = <S extends boolean>(...args: TFillArgs<S>) => Array<S>;

type TCountArgs = [TFlags];

type TCount = (...flags: TCountArgs) => number;

type TIsOnArgs = [TFlags, TIndex];

type TIsOn = (...args: TIsOnArgs) => boolean;

type TFlipDeps = [ISetChecked<boolean>, TToggle<boolean>];

type TFlipResult<E extends IClickEvent> = [TFlipDeps, E];

type TMakeFlip = (
    ...deps: TFlipDeps
) => <E extends IClickEvent>(...event: TClickCell<E>) => TFlipResult<E>;

type TSetArgs<S extends TFlags> = [ISetFlags<S>, S];

type TSetResult<S extends TFlags, E extends IClickEvent> = [TSetArgs<S>, E];

type TMakeSet = <S extends TFlags>(
    ...deps: TSetArgs<S>
) => <E extends IClickEvent>(...event: TClickCell<E>) => TSetResult<S, E>;

type TChooseArgs<S extends TFlags> = [
    ISetFlags<S>,
    S,
    ISetChecked<boolean>,
    TToggle<boolean>,
];

type TChooseResult<S extends TFlags, E extends IClickEvent> = [
    TChooseArgs<S>,
    E,
];

type TMakeChoose = <S extends TFlags>(
    ...deps: TChooseArgs<S>
) => <E extends IClickEvent>(...event: TClickCell<E>) => TChooseResult<S, E>;

export type {
    TAll,
    TChooseArgs,
    TChooseResult,
    TCount,
    TCountArgs,
    TEmpty,
    TFill,
    TFillArgs,
    TFilter,
    TFlag,
    TFlagCell,
    TFlagContext,
    TFlags,
    TFlipDeps,
    TFlipResult,
    TIsOn,
    TIsOnArgs,
    TMakeChoose,
    TMakeFlip,
    TMakeSet,
    TPlaceholder,
    TSelectAllLabel,
    TSetArgs,
    TSetResult,
};

