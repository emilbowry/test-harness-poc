import type {
    IBoundaryRef,
} from "../use-outside-click/use-outside-click.interfaces";
import type {
    TProbeCell,
} from "../use-outside-click/use-outside-click.types";
import type {
    IActive,
    IFocusable,
    IKeyEvent,
} from "./use-focus-trap.interfaces";

type TTab = "Tab";

type TKeydown = "keydown";

type TFocusQuery =
    "a[href], button, input, select, textarea, [tabindex]";

type TMaybeOf<E extends IFocusable> = E | null;

type TMaybeActive = IActive | null;

type TEls = Array<IFocusable>;

type TKeyCell = [IKeyEvent];

type TIsKey = (...event: TKeyCell) => boolean;

type TPeekCell<E extends IFocusable> = [Array<E>];

type TPeek = <E extends IFocusable>(...els: TPeekCell<E>) => TMaybeOf<E>;

type TPickElCell<E extends IFocusable> = [boolean, TMaybeOf<E>, TMaybeOf<E>];

type TPickEl = <E extends IFocusable>(...args: TPickElCell<E>) => TMaybeOf<E>;

type TPickWrapCell<E extends IFocusable> = [
    TMaybeOf<E>,
    TMaybeActive,
    TMaybeOf<E>,
];

type TPickWrap = <E extends IFocusable>(
    ...args: TPickWrapCell<E>
) => TMaybeOf<E>;

type TWrapCell<K extends IKeyEvent> = [IBoundaryRef, K];

type TWrap = <K extends IKeyEvent>(...args: TWrapCell<K>) => TGoCell<K>;

type TGoCell<K extends IKeyEvent> = [TMaybeOf<IFocusable>, K];

type TGo = <K extends IKeyEvent>(...args: TGoCell<K>) => TGoCell<K>;

type TKeyEventCell<E extends IKeyEvent> = [E];

type TTrapResult<T extends TProbeCell, E extends IKeyEvent> = [T, E];

type TTrap<T extends TProbeCell> = <E extends IKeyEvent>(
    ...event: TKeyEventCell<E>
) => TTrapResult<T, E>;

type TMakeTrap = <T extends TProbeCell>(...deps: T) => TTrap<T>;

type TArmArgs<L extends TTrap<TProbeCell>> = [L, boolean];

type TArmWire<L extends TTrap<TProbeCell>> = [VoidFunction, TArmArgs<L>];

type TMakeArm = <L extends TTrap<TProbeCell>>(
    ...deps: TArmArgs<L>
) => TArmWire<L>;

type TDisarmArgs<L extends TTrap<TProbeCell>> = [L];

type TDisarmWire<L extends TTrap<TProbeCell>> = [
    VoidFunction,
    TDisarmArgs<L>,
];

type TMakeDisarm = <L extends TTrap<TProbeCell>>(
    ...deps: TDisarmArgs<L>
) => TDisarmWire<L>;

type TTrapHookArgs = [IBoundaryRef, boolean];

type TUseFocusTrap = (...args: TTrapHookArgs) => boolean;

export type {
    TArmArgs,
    TArmWire,
    TDisarmArgs,
    TDisarmWire,
    TEls,
    TFocusQuery,
    TGo,
    TGoCell,
    TIsKey,
    TKeyCell,
    TKeydown,
    TKeyEventCell,
    TMakeArm,
    TMakeDisarm,
    TMakeTrap,
    TMaybeActive,
    TMaybeOf,
    TPeek,
    TPeekCell,
    TPickEl,
    TPickElCell,
    TPickWrap,
    TPickWrapCell,
    TTab,
    TTrap,
    TTrapHookArgs,
    TTrapResult,
    TUseFocusTrap,
    TWrap,
    TWrapCell,
};
