import type { ISetCount } from "./ticker.interfaces";

type TPrevCell = [number];

type TSucc = (...prev: TPrevCell) => number;

type TTimerId = ReturnType<typeof setInterval>;

type TVoidDep = ISetCount | TTimerId;

type TVoidWired<T extends Array<TVoidDep>> = [VoidFunction, T];

type TTickList = [ISetCount, ...Array<ISetCount>];

type TMakeTick = <T extends TTickList>(...deps: T) => TVoidWired<T>;

type TClearList = [TTimerId, ...Array<TTimerId>];

type TMakeClear = <T extends TClearList>(...deps: T) => TVoidWired<T>;

export type {
    TPrevCell,
    TSucc,
    TTimerId,
    TVoidDep,
    TVoidWired,
    TTickList,
    TMakeTick,
    TClearList,
    TMakeClear,
};
