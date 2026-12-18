import type { TFragmentCell } from "../metadata-line/metadata-line.types";
import type {
    IContext,
    IReactNode,
    ISetActive,
    ITab,
} from "./tab-bar.interfaces";

type TActiveCell = [number, ISetActive<number>];

type TIndex = TActiveCell[0];

type TDoubleNumber = [number, number];

type TActiveContext = IContext<TActiveCell>;

type TIsActive = (...ids: TDoubleNumber) => boolean;

type TSelectArgs<S extends number> = [ISetActive<S>, S];

type TSelectWire<S extends number> = [VoidFunction, TSelectArgs<S>];

type TMakeSelect = <S extends number>(
    ...args: TSelectArgs<S>
) => TSelectWire<S>;

type TToTab = <S extends string>(...cell: TFragmentCell<S>) => ITab<S>;

type TLeafCell<T extends IReactNode> = [T, number];

type TToLeaf = <T extends IReactNode>(...cell: TLeafCell<T>) => ITab<T>;

export type {
    TActiveCell,
    TActiveContext,
    TIndex,
    TIsActive,
    TLeafCell,
    TMakeSelect,
    TSelectArgs,
    TSelectWire,
    TToLeaf,
    TToTab,
};
