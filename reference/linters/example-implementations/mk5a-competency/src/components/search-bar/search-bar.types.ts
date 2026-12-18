import type {
    TIsPresent,
    TItemCell,
} from "../metadata-line/metadata-line.types";
import type { IContext, IReactNode } from "../tab-bar/tab-bar.interfaces";
import type { ISetValue } from "../text-input/text-input.interfaces";
import type { TValueCell } from "../text-input/text-input.types";
import type { IEditEvent } from "./search-bar.interfaces";

type TSearchPlaceholder = "Search";

type TSearchContext = IContext<TValueCell>;

type TTypeDeps = [ISetValue<string>];

type TEditCell<E extends IEditEvent> = [E];

type TTypeResult<E extends IEditEvent> = [TTypeDeps, E];

type TMakeType = (
    ...deps: TTypeDeps
) => <E extends IEditEvent>(...event: TEditCell<E>) => TTypeResult<E>;

type TMakeMatch = (...needle: TItemCell) => TIsPresent;

type TKeepCell = [IReactNode];

type TKeep = (...cell: TKeepCell) => boolean;

type TMakeKeep = (...needle: TItemCell) => TKeep;

export type {
    TEditCell,
    TKeep,
    TKeepCell,
    TMakeKeep,
    TMakeMatch,
    TMakeType,
    TSearchContext,
    TSearchPlaceholder,
    TTypeDeps,
    TTypeResult,
};
