import type { ISetCount } from "./counter.interfaces";
import type { TUpdater } from "./counter.types";
import type {
    IWindowEvent,
    IWindowListener,
} from "./window-counter.interfaces";

type TWindowHandlerDeps = [ISetCount<number>, TUpdater<number>];

type TWindowEventCell<E extends IWindowEvent> = [E];

type TWindowEventResult<
    T extends TWindowHandlerDeps,
    E extends IWindowEvent,
> = [
    T,
    E,
];

type TWindowHandler<T extends TWindowHandlerDeps> = <E extends IWindowEvent>(
    ...event: TWindowEventCell<E>
) => TWindowEventResult<T, E>;

type TMakeWindowHandler = <T extends TWindowHandlerDeps>(
    ...deps: T
) => TWindowHandler<T>;

type TWindowListenerList = [IWindowListener, ...Array<IWindowListener>];

type TWindowListenerWire<T extends Array<IWindowListener>> = [VoidFunction, T];

type TMakeWindowListenerEffect = <T extends TWindowListenerList>(
    ...deps: T
) => TWindowListenerWire<T>;

export type {
    TMakeWindowHandler,
    TMakeWindowListenerEffect,
    TWindowEventCell,
    TWindowEventResult,
    TWindowHandler,
    TWindowHandlerDeps,
    TWindowListenerList,
    TWindowListenerWire,
};
