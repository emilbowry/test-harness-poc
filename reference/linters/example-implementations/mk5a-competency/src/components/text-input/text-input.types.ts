import type {
    IArea,
    IField,
    IFieldRef,
    ISetValue,
} from "./text-input.interfaces";

type TValueCell = [string, ISetValue<string>];

type TFieldEl = IField | IArea;

type TSyncArgs<E extends TFieldEl> = [ISetValue<string>, IFieldRef<E>];

type TWired<E extends TFieldEl> = [VoidFunction, TSyncArgs<E>];

type TMakeSync = <E extends TFieldEl>(...args: TSyncArgs<E>) => TWired<E>;

type TFullWidth = "100%";

type TRowsDefault = 4;

export type {
    TFieldEl,
    TFullWidth,
    TMakeSync,
    TRowsDefault,
    TSyncArgs,
    TValueCell,
    TWired,
};
