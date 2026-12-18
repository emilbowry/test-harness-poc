import type {
    IBoundaryRef,
    IEvent,
    IListener,
} from "./use-outside-click.interfaces";

type TMouseDown = "mousedown";

type TRegions = Array<IBoundaryRef>;

type TPath = Array<EventTarget>;

type TWatchArgs = [TRegions, VoidFunction, boolean];

type TEnabledCell = [boolean];

type TIsLive = (...enabled: TEnabledCell) => boolean;

type TProbeCell = [IBoundaryRef];

type TProbe = (...ref: TProbeCell) => boolean;

type TPathCell = [TPath];

type TMakeProbe = (...path: TPathCell) => TProbe;

type TPathArgs = [TRegions, TPath];

type TIsInPath = (...args: TPathArgs) => boolean;

type THandlerDeps = [TRegions, VoidFunction];

type TEventCell<E extends IEvent> = [E];

type THandlerResult<T extends THandlerDeps, E extends IEvent> = [T, E];

type THandler<T extends THandlerDeps> = <E extends IEvent>(
    ...event: TEventCell<E>
) => THandlerResult<T, E>;

type TMakeHandler = <T extends THandlerDeps>(...deps: T) => THandler<T>;

type TRemoveArgs<L extends IListener> = [L];

type TRemoveWire<L extends IListener> = [VoidFunction, TRemoveArgs<L>];

type TMakeRemove = <L extends IListener>(
    ...deps: TRemoveArgs<L>
) => TRemoveWire<L>;

type TSetupArgs<L extends IListener> = [L, boolean];

type TSetupWire<L extends IListener> = [VoidFunction, TSetupArgs<L>];

type TMakeSetup = <L extends IListener>(
    ...deps: TSetupArgs<L>
) => TSetupWire<L>;

type TUseOutsideClick = (...args: TWatchArgs) => boolean;

export type {
    TEnabledCell,
    TEventCell,
    THandler,
    THandlerDeps,
    THandlerResult,
    TIsInPath,
    TIsLive,
    TMakeHandler,
    TMakeProbe,
    TMakeRemove,
    TMakeSetup,
    TMouseDown,
    TPath,
    TPathArgs,
    TPathCell,
    TProbe,
    TProbeCell,
    TRegions,
    TRemoveArgs,
    TRemoveWire,
    TSetupArgs,
    TSetupWire,
    TUseOutsideClick,
    TWatchArgs,
};
