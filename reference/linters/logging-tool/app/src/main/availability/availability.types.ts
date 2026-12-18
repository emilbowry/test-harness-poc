import type {
    IAsyncPromise,
    IDependencies,
    TAvailable,
    TCell,
    TChecking,
    TDeviceAvailability,
    TDeviceSummaryArray,
    TEffectResult,
    TEffectWire,
    TUnavailable,
} from "../../shared/contracts/contracts.js";
import type { IReason } from "../download/download.interfaces.js";
import type {
    TDeviceAccess,
    TDeviceSession,
} from "../download/download.types.js";
import type { TDeviceConfig } from "../settings/settings.types.js";

type TAvailabilityInput<
    D extends TDeviceConfig,
    N extends number,
> = [D, N];

type TAccessAvailabilityInput<
    D extends TDeviceConfig,
    N extends number,
> = [TDeviceAccess<D>, N];

type TSummaryInput<
    D extends TDeviceConfig,
    N extends number,
    A extends TDeviceAvailability,
> = [D, N, A];

type TAvailabilitySummary<
    D extends TDeviceConfig,
    N extends number,
    A extends TDeviceAvailability,
> = [N, D["title"], D["connection"]["protocol"], A];

type TSummaryOf = <
    D extends TDeviceConfig,
    N extends number,
    A extends TDeviceAvailability,
>(...input: TSummaryInput<D, N, A>) => TAvailabilitySummary<D, N, A>;

type TDeviceConfigs = Array<TDeviceConfig>;

type TConfiguredDevice<D extends TDeviceConfigs> = D[number];

type TConnectedDeviceState<
    D extends TDeviceConfig,
    N extends number,
    S extends TDeviceSession<D>,
> = [TAvailabilitySummary<D, N, TAvailable>, S, null];

type TDisconnectedDeviceState<
    D extends TDeviceConfig,
    N extends number,
    R extends IReason,
> = [TAvailabilitySummary<D, N, TUnavailable>, null, R];

type TDeviceConnectionState<
    D extends TDeviceConfig,
    N extends number,
> =
    | TConnectedDeviceState<D, N, TDeviceSession<D>>
    | TDisconnectedDeviceState<D, N, IReason>;

type TMaybeDeviceSession = TDeviceSession<TDeviceConfig> | null;

type TMaybeDeviceConnectionState =
    | TDeviceConnectionState<TDeviceConfig, number>
    | null;

type TConnectedDeviceArm<
    D extends TDeviceConfig,
    N extends number,
> = <S extends TDeviceSession<D>>(
    ...session: TCell<S>
) => TConnectedDeviceState<D, N, S>;

type TConnectedDeviceArmFor = <
    D extends TDeviceConfig,
    N extends number,
>(...input: TAvailabilityInput<D, N>) => TConnectedDeviceArm<D, N>;

type TDisconnectedDeviceArm<
    D extends TDeviceConfig,
    N extends number,
> = <R extends IReason>(
    ...reason: TCell<R>
) => TDisconnectedDeviceState<D, N, R>;

type TDisconnectedDeviceArmFor = <
    D extends TDeviceConfig,
    N extends number,
>(...input: TAvailabilityInput<D, N>) => TDisconnectedDeviceArm<D, N>;

type TDeviceAccessConnectionOf = <
    D extends TDeviceConfig,
    N extends number,
    A extends IDependencies,
>(...deps: TDeviceAccessConnectionDeps<D, N, A>) => TEffectWire<
    TDeviceAccessConnectionDeps<D, N, A>
>;

type TDeviceConnectionAttach<
    D extends TDeviceConfig,
    N extends number,
    A extends IDependencies,
> = <P extends IAsyncPromise<TDeviceConnectionState<D, N>>>(
    ...promise: TCell<P>
) => TEffectResult<A, TCell<P>>;

type TDeviceAccessConnectionDeps<
    D extends TDeviceConfig,
    N extends number,
    A extends IDependencies,
> = [TDeviceAccess<D>, N, TDeviceConnectionAttach<D, N, A>];

type TConfigurationSummaryOf = <
    D extends TDeviceConfig,
    N extends number,
>(...input: TAvailabilityInput<D, N>) => TAvailabilitySummary<
    D,
    N,
    TChecking
>;

type TConfigurationSummariesOf = <D extends TDeviceConfigs>(
    ...devices: TCell<D>
) => TDeviceSummaryArray<TAvailabilitySummary<
    TConfiguredDevice<D>,
    number,
    TDeviceAvailability
>>;

export type {
    TAvailabilityInput,
    TAccessAvailabilityInput,
    TAvailabilitySummary,
    TConnectedDeviceArm,
    TConnectedDeviceArmFor,
    TConnectedDeviceState,
    TConfigurationSummariesOf,
    TConfigurationSummaryOf,
    TConfiguredDevice,
    TDeviceConfigs,
    TDeviceAccessConnectionDeps,
    TDeviceAccessConnectionOf,
    TDeviceConnectionAttach,
    TDeviceConnectionState,
    TMaybeDeviceSession,
    TMaybeDeviceConnectionState,
    TDisconnectedDeviceArm,
    TDisconnectedDeviceArmFor,
    TDisconnectedDeviceState,
    TSummaryOf,
};
