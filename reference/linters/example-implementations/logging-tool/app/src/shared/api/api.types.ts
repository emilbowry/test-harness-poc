import type {
    IAsyncPromise,
    TCell,
    TDeviceSummaries,
    TDeviceSummary,
    TLoginResult,
    TTextPair,
    TTransferResult,
} from "../contracts/contracts.js";
import type {
    IProgressSubscription,
} from "./api.interfaces.js";

type TConfiguredQueryTag = "configured";

type TConfiguredQuery = TCell<TConfiguredQueryTag>;

type TConfiguredReply<
    Q extends TConfiguredQuery,
    D extends TDeviceSummaries,
> = [
    D,
    Q,
];

type TAvailabilityReply<
    Q extends TCell<number>,
    S extends TDeviceSummary,
> = [S, Q];

type TTransferReply<
    Q extends TCell<number>,
    R extends TTransferResult,
> = [R, Q];

type TConfiguredRequest = <Q extends TConfiguredQuery>(
    ...query: Q
) => IAsyncPromise<TConfiguredReply<Q, TDeviceSummaries>>;

type TAvailabilityRequest = <Q extends TCell<number>>(
    ...query: Q
) => IAsyncPromise<TAvailabilityReply<Q, TDeviceSummary>>;

type TTransferRequest = <Q extends TCell<number>>(
    ...query: Q
) => IAsyncPromise<TTransferReply<Q, TTransferResult>>;

type TLoginReply<
    Q extends TTextPair,
    R extends TLoginResult,
> = [R, Q[0]];

type TLoginRequest = <Q extends TTextPair>(
    ...query: Q
) => IAsyncPromise<TLoginReply<Q, TLoginResult>>;

type TConfiguredApiEntry = ["configured", TConfiguredRequest];

type TAvailabilityApiEntry = ["availability", TAvailabilityRequest];

type TStartApiEntry = ["start", TTransferRequest];

type TLoginApiEntry = ["login", TLoginRequest];

type TProgressApiEntry = ["progress", IProgressSubscription];

type TTransferApiEntry =
    | TConfiguredApiEntry
    | TAvailabilityApiEntry
    | TStartApiEntry
    | TLoginApiEntry
    | TProgressApiEntry;

type TTransferApiKey = TTransferApiEntry[0];

type TTransferApiLookup<K extends TTransferApiKey> = [
    K,
    TTransferApiEntry[1],
];

type TTransferApiValue<K extends TTransferApiKey> = Extract<
    TTransferApiEntry,
    TTransferApiLookup<K>
>[1];

type TTransferApi = {
    [K in TTransferApiKey]: TTransferApiValue<K>;
};

type TConfiguredReplyArm<Q extends TConfiguredQuery> = <
    D extends TDeviceSummaries,
>(...devices: TCell<D>) => TConfiguredReply<Q, D>;

type TConfiguredReplyFor = <Q extends TConfiguredQuery>(
    ...query: Q
) => TConfiguredReplyArm<Q>;

type TAvailabilityReplyArm<Q extends TCell<number>> = <
    S extends TDeviceSummary,
>(...summary: TCell<S>) => TAvailabilityReply<Q, S>;

type TAvailabilityReplyFor = <Q extends TCell<number>>(
    ...query: Q
) => TAvailabilityReplyArm<Q>;

type TTransferReplyArm<Q extends TCell<number>> = <
    R extends TTransferResult,
>(...result: TCell<R>) => TTransferReply<Q, R>;

type TTransferReplyFor = <Q extends TCell<number>>(
    ...query: Q
) => TTransferReplyArm<Q>;

export type {
    TAvailabilityReply,
    TAvailabilityReplyArm,
    TAvailabilityReplyFor,
    TAvailabilityApiEntry,
    TAvailabilityRequest,
    TConfiguredApiEntry,
    TConfiguredQuery,
    TConfiguredReply,
    TConfiguredReplyArm,
    TConfiguredReplyFor,
    TConfiguredRequest,
    TLoginReply,
    TLoginApiEntry,
    TLoginRequest,
    TProgressApiEntry,
    TTransferApi,
    TTransferApiEntry,
    TTransferApiKey,
    TTransferApiLookup,
    TTransferApiValue,
    TTransferReply,
    TTransferReplyArm,
    TTransferReplyFor,
    TTransferRequest,
    TStartApiEntry,
};
