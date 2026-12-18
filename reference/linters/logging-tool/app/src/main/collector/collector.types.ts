import type {
    IDependencies,
    IAsyncPromise,
    TCell,
    TDeviceSummaries,
    TDeviceIndex,
    TDeviceSummary,
    TEffectWire,
    TEffectResult,
    TLoginResult,
    TTextPair,
    TTransferResult,
    TTruth,
} from "../../shared/contracts/contracts.js";
import type {
    TAuthenticatedWire,
    TMaybeAuthSession,
    TVaultAccount,
} from "../auth/auth.types.js";
import type {
    TAccessAvailabilityInput,
    TDeviceConnectionState,
    TMaybeDeviceConnectionState,
    TMaybeDeviceSession,
} from "../availability/availability.types.js";
import type {
    TMaybeDeviceAccess,
    TMaybeDeviceAccesses,
    TDeviceSession,
    TProgressSinkWire,
} from "../download/download.types.js";
import type {
    TConfigJson,
    TDeviceConfig,
    TMaybeDevice,
} from "../settings/settings.types.js";
import type {
    TConfiguredQuery,
    TLoginReply,
} from "../../shared/api/api.types.js";
import type { IProgressEventListener } from "../../shared/api/api.interfaces.js";

type TMainQuery = TConfiguredQuery | TCell<number> | TTextPair;

type TMainPayload =
    | TDeviceSummaries
    | TDeviceSummary
    | TTransferResult;

type TMainInvokeInput<Q extends TMainQuery> = [
    IProgressEventListener,
    Q,
];

type TMainReply<P extends TMainPayload, Q extends TMainQuery> = [P, Q];

type TMainHandler<
    Q extends TMainQuery,
    P extends TMainPayload,
> = <I extends Q>(...input: TMainInvokeInput<I>) => IAsyncPromise<
    TMainReply<P, I>
>;

type TMaybeDependency<V extends IDependencies[number]> = V | null;

type TTrustedSelectionInput<V extends IDependencies[number]> = [
    TMaybeDependency<V>,
    TTruth,
];

type TTrustedSelection = <V extends IDependencies[number]>(
    ...input: TTrustedSelectionInput<V>
) => TMaybeDependency<V>;

type TConfiguredConnectionState = TDeviceConnectionState<
    TConfigJson["devices"][number],
    number
>;

type TConnectionRegistryEntry<S extends TDeviceSummary> = [
    S,
    TMaybeDeviceConnectionState,
];

type TConnectionRegistry = Array<
    TConnectionRegistryEntry<TDeviceSummary>
>;

type TConnectionPendings = Array<TTruth>;

type TTransferStartDeps = [TConnectionPendings, string];

type TTransferStartInput = [
    TDeviceSession<TDeviceConfig>,
    TDeviceIndex,
    IProgressEventListener,
];

type TTransferStartResult<
    D extends TTransferStartDeps,
    I extends TTransferStartInput,
> = [IAsyncPromise<TTransferResult>, D, I];

type TTransferStart<D extends TTransferStartDeps> = <
    I extends TTransferStartInput,
>(...input: I) => TTransferStartResult<D, I>;

type TTransferStartFor = <D extends TTransferStartDeps>(
    ...deps: D
) => TTransferStart<D>;

type TProgressSendWire = TProgressSinkWire<TCell<IProgressEventListener>>;

type TTransferPendingClearDeps = [
    TConnectionPendings,
    TDeviceIndex,
];

type TDeviceAccessState = [TMaybeDeviceAccesses];

type TAuthState = [TMaybeAuthSession];

type TAuthenticationPresent = (
    ...state: TAuthState
) => TTruth;

type TAccessStartInput = [TMaybeDeviceAccess, number];

type TMaybeDeviceSummary = TDeviceSummary | null;

type TSummarySelectionInput = [TDeviceSummaries, TDeviceIndex];

type TMaybeSummaryWire<I extends TSummarySelectionInput> = [
    TMaybeDeviceSummary,
    I,
];

type TMaybeSummaryOf = <I extends TSummarySelectionInput>(
    ...input: I
) => TMaybeSummaryWire<I>;

type TAccessSummaryStartInput = [
    TMaybeDeviceAccess,
    number,
    TDeviceSummary,
];

type TAccessStartDeps = [
    TConnectionRegistry,
    TConnectionPendings,
    TConnectionRefreshAttach<TConnectionRefreshAttachDeps>,
    TDeviceSummaries,
];

type TAccessStart<D extends TAccessStartDeps> = <
    I extends TAccessStartInput,
>(...input: I) => TEffectResult<D, I>;

type TAccessStartFor = <D extends TAccessStartDeps>(
    ...deps: D
) => TAccessStart<D>;

type TAccessSummaryStart<D extends TAccessStartDeps> = <
    I extends TAccessSummaryStartInput,
>(...state: TEffectResult<D, I>) => TEffectResult<D, I>;

type TAuthenticatedUpdateDeps = [
    TAuthState,
    TDeviceAccessState,
    TConfigJson["devices"],
    TAccessStart<TAccessStartDeps>,
];

type TAuthenticatedUpdate<D extends TAuthenticatedUpdateDeps> = <
    W extends TAuthenticatedWire<TTextPair, TVaultAccount>,
>(...authenticated: TCell<W>) => TEffectResult<D, TCell<W>>;

type TAuthenticatedUpdateFor = <D extends TAuthenticatedUpdateDeps>(
    ...deps: D
) => TAuthenticatedUpdate<D>;

type TUpdatedAuthentication = TEffectResult<
    TAuthenticatedUpdateDeps,
    TCell<TAuthenticatedWire<TTextPair, TVaultAccount>>
>;

type TLoginSuccessReplyFor = <Q extends TTextPair>(
    ...query: Q
) => (
    ...updated: TCell<TUpdatedAuthentication>
) => TLoginReply<Q, TLoginResult>;

type TLoginFailureReplyFor = <Q extends TTextPair>(
    ...query: Q
) => (
    ...reason: TCell<Error>
) => TLoginReply<Q, TLoginResult>;

type TLoginHandler = <Q extends TTextPair>(
    ...input: TMainInvokeInput<Q>
) => IAsyncPromise<TLoginReply<Q, TLoginResult>>;

type TRegistryEntryOf = <S extends TDeviceSummary>(
    ...summary: TCell<S>
) => TConnectionRegistryEntry<S>;

type TRegistrySummaryOf = <
    E extends TConnectionRegistryEntry<TDeviceSummary>,
>(...entry: TCell<E>) => E[0];

type TRegistrySummaryWire<R extends TConnectionRegistry> = [
    TDeviceSummaries,
    R,
];

type TRegistrySummariesOf = <R extends TConnectionRegistry>(
    ...registry: TCell<R>
) => TRegistrySummaryWire<R>;

type TSessionSelectionInput<
    R extends TConnectionRegistry,
    N extends number,
> = [R, N];

type TSessionSelectionWire<
    R extends TConnectionRegistry,
    N extends number,
> = [TMaybeDeviceSession, R, N];

type TMaybeSessionOf = <
    R extends TConnectionRegistry,
    N extends number,
>(...input: TSessionSelectionInput<R, N>) => TSessionSelectionWire<R, N>;

type TMaybeStateWire<
    R extends TConnectionRegistry,
    N extends number,
> = [TMaybeDeviceConnectionState, R, N];

type TMaybeRegistryEntry =
    | TConnectionRegistryEntry<TDeviceSummary>
    | null;

type TMaybeRegistryEntryWire<
    R extends TConnectionRegistry,
    N extends number,
> = [TMaybeRegistryEntry, R, N];

type TMaybeRegistryEntryOf = <
    R extends TConnectionRegistry,
    N extends number,
>(...input: TSessionSelectionInput<R, N>) => TMaybeRegistryEntryWire<R, N>;

type TMaybeStateOf = <
    R extends TConnectionRegistry,
    N extends number,
>(...input: TSessionSelectionInput<R, N>) => TMaybeStateWire<R, N>;

type TConnectionRefreshUpdateDeps = [
    TConnectionRegistry,
    TConnectionPendings,
];

type TConnectionRefreshUpdate<
    D extends TConnectionRefreshUpdateDeps,
> = <S extends TConfiguredConnectionState>(
    ...state: TCell<S>
) => TEffectResult<D, TCell<S>>;

type TConnectionRefreshUpdateFor = <
    D extends TConnectionRefreshUpdateDeps,
>(...deps: D) => TConnectionRefreshUpdate<D>;

type TConnectionRefreshAttachDeps = [
    TConnectionRefreshUpdate<TConnectionRefreshUpdateDeps>,
];

type TConnectionRefreshAttach<
    D extends TConnectionRefreshAttachDeps,
> = <P extends IAsyncPromise<TConfiguredConnectionState>>(
    ...promise: TCell<P>
) => TEffectResult<D, TCell<P>>;

type TConnectionRefreshAttachFor = <
    D extends TConnectionRefreshAttachDeps,
>(...deps: D) => TConnectionRefreshAttach<D>;

type TConnectionPendingOf = (
    ...summary: TCell<TDeviceSummary>
) => TTruth;

type TAccessSelectionInput<N extends number> = [
    TDeviceAccessState,
    N,
];

type TMaybeAccessWire<N extends number> = [
    TMaybeDeviceAccess,
    TDeviceAccessState,
    N,
];

type TMaybeAccessOf = <N extends number>(
    ...input: TAccessSelectionInput<N>
) => TMaybeAccessWire<N>;

type TAccessReconnect = <
    D extends TReconnectDeps,
    C extends TDeviceConfig,
    N extends number,
>(...state: TEffectResult<
    D,
    TAccessAvailabilityInput<C, N>
>) => TEffectResult<D, TAccessAvailabilityInput<C, N>>;

type TReconnectDeps = [
    TConnectionPendings,
    TConnectionRefreshAttach<TConnectionRefreshAttachDeps>,
    TDeviceAccessState,
];

type TReconnect<D extends TReconnectDeps> = <
    N extends number,
>(...index: TCell<N>) => TEffectResult<
    D,
    TCell<N>
>;

type TReconnectFor = <D extends TReconnectDeps>(
    ...deps: D
) => TReconnect<D>;

type TAvailabilitySummaryDeps = [
    TConnectionRegistry,
    TReconnect<TReconnectDeps>,
];

type TAvailabilitySummaryInput<
    E extends TConnectionRegistryEntry<TDeviceSummary>,
    C extends TDeviceConfig,
    N extends number,
> = [E, C, N];

type TAvailabilitySummaryWire<
    D extends TAvailabilitySummaryDeps,
    I extends TAvailabilitySummaryInput<
        TConnectionRegistryEntry<TDeviceSummary>,
        TDeviceConfig,
        number
    >,
> = [TDeviceSummary, D, I];

type TAvailabilitySummaryResult<
    D extends TAvailabilitySummaryDeps,
    E extends TConnectionRegistryEntry<TDeviceSummary>,
    C extends TDeviceConfig,
    N extends number,
> = TAvailabilitySummaryWire<
    D,
    TAvailabilitySummaryInput<E, C, N>
>;

type TAvailabilitySummary<D extends TAvailabilitySummaryDeps> = <
    E extends TConnectionRegistryEntry<TDeviceSummary>,
    C extends TDeviceConfig,
    N extends number,
>(...input: TAvailabilitySummaryInput<E, C, N>) => TAvailabilitySummaryResult<
    D,
    E,
    C,
    N
>;

type TAvailabilitySummaryFor = <D extends TAvailabilitySummaryDeps>(
    ...deps: D
) => TAvailabilitySummary<D>;

type TAvailabilityResponseDeps = [
    TAvailabilitySummary<TAvailabilitySummaryDeps>,
    TConfigJson["devices"],
];

type TAvailabilityResponseInput<
    E extends TConnectionRegistryEntry<TDeviceSummary>,
    N extends number,
> = [E, N];

type TAvailabilityResponseWire<
    D extends TAvailabilityResponseDeps,
    I extends TAvailabilityResponseInput<
        TConnectionRegistryEntry<TDeviceSummary>,
        number
    >,
    C extends TDeviceConfig,
> = [TDeviceSummary, D, I, C];

type TAvailabilityResponse<D extends TAvailabilityResponseDeps> = <
    E extends TConnectionRegistryEntry<TDeviceSummary>,
    N extends number,
>(...input: TAvailabilityResponseInput<E, N>) => IAsyncPromise<
    TAvailabilityResponseWire<
        D,
        TAvailabilityResponseInput<E, N>,
        TDeviceConfig
    >
>;

type TAvailabilityResponseFor = <D extends TAvailabilityResponseDeps>(
    ...deps: D
) => TAvailabilityResponse<D>;

type TAvailabilityResponseArmDeps<
    D extends TAvailabilityResponseDeps,
    I extends TAvailabilityResponseInput<
        TConnectionRegistryEntry<TDeviceSummary>,
        number
    >,
> = [D, I];

type TAvailabilityResponseArm<
    D extends TAvailabilityResponseDeps,
    I extends TAvailabilityResponseInput<
        TConnectionRegistryEntry<TDeviceSummary>,
        number
    >,
> = <C extends TDeviceConfig>(
    ...config: TCell<C>
) => TAvailabilityResponseWire<D, I, C>;

type TAvailabilityResponseArmFor = <
    D extends TAvailabilityResponseDeps,
    I extends TAvailabilityResponseInput<
        TConnectionRegistryEntry<TDeviceSummary>,
        number
    >,
>(
    ...deps: TAvailabilityResponseArmDeps<D, I>
) => TAvailabilityResponseArm<D, I>;

type TAnyAvailabilityResponseWire = TAvailabilityResponseWire<
    TAvailabilityResponseDeps,
    TAvailabilityResponseInput<
        TConnectionRegistryEntry<TDeviceSummary>,
        number
    >,
    TDeviceConfig
>;

type TAvailabilityResponseSelect = <
    W extends TAnyAvailabilityResponseWire,
>(...response: TCell<W>) => W[0];

type TAvailabilityResponsePromise = IAsyncPromise<
    TAnyAvailabilityResponseWire
>;

type TDeviceSelectionInput<N extends number> = [
    TConfigJson["devices"],
    N,
];

type TMaybeDeviceWire<N extends number> = [
    TMaybeDevice,
    TConfigJson["devices"],
    N,
];

type TMaybeDeviceOf = <N extends number>(
    ...input: TDeviceSelectionInput<N>
) => TMaybeDeviceWire<N>;

type TSessionAvailable = (
    ...session: TCell<TMaybeDeviceSession>
) => TTruth;

type TTransferFailureMessage =
    | "Device is unavailable"
    | "Transfer already in progress";

type TTransferFailureMessageWire<S extends TMaybeDeviceSession> = [
    TTransferFailureMessage,
    S,
];

type TTransferFailureMessageOf = <S extends TMaybeDeviceSession>(
    ...session: TCell<S>
) => TTransferFailureMessageWire<S>;

type TUnavailableSummaryWire<S extends TDeviceSummary> = [
    TDeviceSummary,
    S,
];

type TUnavailableSummaryOf = <S extends TDeviceSummary>(
    ...summary: TCell<S>
) => TUnavailableSummaryWire<S>;

export type {
    TAccessReconnect,
    TAccessStart,
    TAccessStartDeps,
    TAccessStartFor,
    TAccessStartInput,
    TAccessSummaryStart,
    TAccessSummaryStartInput,
    TAccessSelectionInput,
    TConfiguredConnectionState,
    TConnectionPendings,
    TConnectionPendingOf,
    TConnectionRefreshAttach,
    TConnectionRefreshAttachDeps,
    TConnectionRefreshAttachFor,
    TConnectionRefreshUpdate,
    TConnectionRefreshUpdateDeps,
    TConnectionRefreshUpdateFor,
    TConnectionRegistry,
    TConnectionRegistryEntry,
    TProgressSendWire,
    TTransferStart,
    TTransferStartDeps,
    TTransferStartFor,
    TTransferStartInput,
    TTransferStartResult,
    TTransferPendingClearDeps,
    TDeviceAccessState,
    TAuthState,
    TAuthenticationPresent,
    TAuthenticatedUpdate,
    TAuthenticatedUpdateDeps,
    TAuthenticatedUpdateFor,
    TUpdatedAuthentication,
    TAvailabilitySummary,
    TAvailabilitySummaryDeps,
    TAvailabilitySummaryFor,
    TAvailabilitySummaryInput,
    TAvailabilitySummaryResult,
    TAvailabilitySummaryWire,
    TAvailabilityResponse,
    TAvailabilityResponseArm,
    TAvailabilityResponseArmDeps,
    TAvailabilityResponseArmFor,
    TAvailabilityResponseDeps,
    TAvailabilityResponseFor,
    TAvailabilityResponseInput,
    TAvailabilityResponsePromise,
    TAvailabilityResponseSelect,
    TAvailabilityResponseWire,
    TAnyAvailabilityResponseWire,
    TDeviceSelectionInput,
    TMainHandler,
    TLoginFailureReplyFor,
    TLoginHandler,
    TLoginSuccessReplyFor,
    TMainInvokeInput,
    TMainPayload,
    TMainQuery,
    TMainReply,
    TMaybeRegistryEntry,
    TMaybeDependency,
    TMaybeAccessOf,
    TMaybeAccessWire,
    TMaybeDeviceSummary,
    TMaybeSummaryOf,
    TMaybeSummaryWire,
    TMaybeDeviceOf,
    TMaybeDeviceWire,
    TMaybeRegistryEntryOf,
    TMaybeRegistryEntryWire,
    TMaybeSessionOf,
    TMaybeStateOf,
    TMaybeStateWire,
    TReconnect,
    TReconnectDeps,
    TReconnectFor,
    TRegistryEntryOf,
    TRegistrySummariesOf,
    TRegistrySummaryOf,
    TRegistrySummaryWire,
    TSessionSelectionInput,
    TSessionSelectionWire,
    TSummarySelectionInput,
    TSessionAvailable,
    TTransferFailureMessageOf,
    TTransferFailureMessage,
    TTransferFailureMessageWire,
    TTrustedSelection,
    TTrustedSelectionInput,
    TUnavailableSummaryOf,
    TUnavailableSummaryWire,
};

type TConfiguredHandlerDeps = [TConnectionRegistry, TAuthState];
type TConfiguredHandlerFor = (...deps: TConfiguredHandlerDeps) => TMainHandler<TConfiguredQuery, TDeviceSummaries>;
type TAvailabilityHandlerDeps = [TConnectionRegistry, TAuthState, TAvailabilityResponse<TAvailabilityResponseDeps>];
type TAvailabilityHandlerFor = (...deps: TAvailabilityHandlerDeps) => TMainHandler<TCell<number>, TDeviceSummary>;
type TStartHandlerDeps = [TConnectionRegistry, TAuthState, TConnectionPendings, TTransferStart<TTransferStartDeps>];
type TStartHandlerFor = (...deps: TStartHandlerDeps) => TMainHandler<TCell<number>, TTransferResult>;
type TLoginHandlerFor = (...deps: TCell<TAuthenticatedUpdate<TAuthenticatedUpdateDeps>>) => TLoginHandler;
type TCollector = [
    ReturnType<TConfiguredHandlerFor>,
    ReturnType<TAvailabilityHandlerFor>,
    ReturnType<TStartHandlerFor>,
    TLoginHandler,
    VoidFunction,
];
type TCreateCollector = () => TCollector;
type TCloseEntry = <E extends TConnectionRegistryEntry<TDeviceSummary>>(...entry: TCell<E>) => TCell<E>;
export type { TConfiguredHandlerFor, TAvailabilityHandlerFor, TStartHandlerFor, TLoginHandlerFor, TCollector, TCreateCollector, TCloseEntry };
