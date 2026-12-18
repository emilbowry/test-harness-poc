import type { ISetChecked } from "../checkbox/checkbox.interfaces";
import type { TToggleCell } from "../checkbox/checkbox.types";
import type { IKeyEvent } from "../use-focus-trap/use-focus-trap.interfaces";
import type { TKeyEventCell } from "../use-focus-trap/use-focus-trap.types";

type TEscape = "Escape";

type THidden = "hidden";

type TOff = false;

type TZOverlay = 100;

type TEscDeps = [ISetChecked<boolean>];

type TEscResult<T extends TEscDeps, E extends IKeyEvent> = [T, E];

type TEsc<T extends TEscDeps> = <E extends IKeyEvent>(
    ...event: TKeyEventCell<E>
) => TEscResult<T, E>;

type TMakeEsc = <T extends TEscDeps>(...deps: T) => TEsc<T>;

type TEscArmArgs<L extends TEsc<TEscDeps>> = [L, boolean];

type TEscArmWire<L extends TEsc<TEscDeps>> = [VoidFunction, TEscArmArgs<L>];

type TMakeEscArm = <L extends TEsc<TEscDeps>>(
    ...deps: TEscArmArgs<L>
) => TEscArmWire<L>;

type TEscDisarmArgs<L extends TEsc<TEscDeps>> = [L];

type TEscDisarmWire<L extends TEsc<TEscDeps>> = [
    VoidFunction,
    TEscDisarmArgs<L>,
];

type TMakeEscDisarm = <L extends TEsc<TEscDeps>>(
    ...deps: TEscDisarmArgs<L>
) => TEscDisarmWire<L>;

type TLockWire<F extends boolean> = [VoidFunction, TToggleCell<F>];

type TMakeLock = <F extends boolean>(...deps: TToggleCell<F>) => TLockWire<F>;

export type {
    TEsc,
    TEscape,
    TEscArmArgs,
    TEscArmWire,
    TEscDeps,
    TEscDisarmArgs,
    TEscDisarmWire,
    TEscResult,
    THidden,
    TLockWire,
    TMakeEsc,
    TMakeEscArm,
    TMakeEscDisarm,
    TMakeLock,
    TOff,
    TZOverlay,
};
