import type { ICountDispatch } from "./reducer-counter.interfaces";

type TCountAction = 1 | -1;

type TCountStep = [number, TCountAction];

type TReduceCount = (...args: TCountStep) => number;

type TDispatchDep = ICountDispatch | TCountAction;

type TDispatchList = [ICountDispatch, TCountAction, ...Array<TDispatchDep>];

type TDispatchWire<T extends Array<TDispatchDep>> = [VoidFunction, T];

type TMakeDispatch = <T extends TDispatchList>(...deps: T) => TDispatchWire<T>;

export type {
    TCountAction,
    TCountStep,
    TDispatchDep,
    TDispatchList,
    TDispatchWire,
    TMakeDispatch,
    TReduceCount,
};
