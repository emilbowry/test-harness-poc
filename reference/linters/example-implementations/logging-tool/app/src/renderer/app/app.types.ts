import type {
    IDependencies,
    TCell,
    TDeviceSummaries,
    TDeviceSummary,
    TDeviceSummaryArray,
    TEffectResult,
    TEffectWire,
    TLoginResult,
    TMaybeTransferResult,
    TMaybeTransferProgress,
    TMaybeNumber,
    TMaybeText,
    TMillisecondsPerSecond,
    TTextPair,
    TTransferResult,
    TTransferPhase,
    TTransferProgress,
    TTransferProgresses,
    TTruth,
} from "../../shared/contracts/contracts.js";
import type {
    TAvailabilityReply,
    TConfiguredQuery,
    TConfiguredReply,
    TLoginReply,
    TTransferReply,
} from "../../shared/api/api.types.js";
import type {
    IAnyElement,
    IChildrenProps,
    IComponent,
    IEffectCallback,
    IElement,
    ISetState,
} from "../../ui-library/react/react.interfaces.js";
import type {
    IProgressEventListener,
} from "../../shared/api/api.interfaces.js";
import type { IStyle } from "../../ui-library/style/style.interfaces.js";
import type {
    IEditEvent,
    ISubmitEvent,
} from "./app.interfaces.js";

type TAppStatus =
    | "checking"
    | "idle"
    | "transferring"
    | "success"
    | "error";

type TMaybeIdentity = TTextPair | null;

type TLoginReplyDeps = [
    ISetState<TMaybeIdentity>,
    ISetState<TTruth>,
    ISetState<TMaybeText>,
];

type TLoginReplyHandler<D extends TLoginReplyDeps> = <
    Q extends TTextPair,
    R extends TLoginResult,
>(...reply: TCell<TLoginReply<Q, R>>) => TEffectResult<
    D,
    TCell<TLoginReply<Q, R>>
>;

type TLoginReplyHandlerFor = <D extends TLoginReplyDeps>(
    ...deps: D
) => TLoginReplyHandler<D>;

type TLoginDeps = [
    TTextPair,
    ISetState<TMaybeIdentity>,
    ISetState<TTruth>,
    ISetState<TMaybeText>,
];

type TSubmitDeps = TCell<TEffectWire<TLoginDeps>>;

type TSubmitHandler<D extends TSubmitDeps> = <E extends ISubmitEvent>(
    ...event: TCell<E>
) => TEffectResult<D, TCell<E>>;

type TSubmitHandlerFor = <D extends TSubmitDeps>(
    ...deps: D
) => TSubmitHandler<D>;

type TEditDeps = TCell<ISetState<string>>;

type TEditHandler<D extends TEditDeps> = <E extends IEditEvent>(
    ...event: TCell<E>
) => TEffectResult<D, TCell<E>>;

type TEditHandlerFor = <D extends TEditDeps>(
    ...deps: D
) => TEditHandler<D>;

type TResultReplyDeps = [
    ISetState<TAppStatus>,
    ISetState<TMaybeTransferResult>,
];

type TResultReplyHandler<D extends TResultReplyDeps> = <
    Q extends TCell<number>,
    R extends TTransferResult,
>(...reply: TCell<TTransferReply<Q, R>>) => TEffectResult<
    D,
    TCell<TTransferReply<Q, R>>
>;

type TResultReplyHandlerFor = <D extends TResultReplyDeps>(
    ...deps: D
) => TResultReplyHandler<D>;

type TProgressChoice<
    C extends TMaybeTransferProgress,
    P extends TTransferProgress,
> = C | P;

type TProgressReplacement<P extends TTransferProgress> = <
    C extends TMaybeTransferProgress,
>(...current: TCell<C>) => TProgressChoice<C, P>;

type TProgressReplacementFor = <P extends TTransferProgress>(
    ...progress: TCell<P>
) => TProgressReplacement<P>;

type TProgressMatchInput = [
    TMaybeTransferProgress,
    TTransferProgress,
];

type TProgressMatches = (
    ...input: TProgressMatchInput
) => TTruth;

type TReplacedProgress<
    S extends TTransferProgresses,
    P extends TTransferProgress,
> = TProgressChoice<S[number], P>;

type TReplaceProgress<P extends TTransferProgress> = <
    S extends TTransferProgresses,
>(...progresses: TCell<S>) => Array<TReplacedProgress<S, P>>;

type TReplaceProgressFor = <P extends TTransferProgress>(
    ...progress: TCell<P>
) => TReplaceProgress<P>;

type TBoundaryDecoded<
    V extends IDependencies[number],
    I extends IDependencies[number],
> = [V, TTruth, I];

type TArrayBoundaryWire<I extends IDependencies[number]> = [
    IDependencies,
    I,
];

type TArrayBoundaryOf = <I extends IDependencies[number]>(
    ...input: TCell<I>
) => TArrayBoundaryWire<I>;

type TNumberBoundaryOf = <I extends IDependencies[number]>(
    ...input: TCell<I>
) => TBoundaryDecoded<number, I>;

type TNumberBoundaryValue<I extends IDependencies[number]> =
    TBoundaryDecoded<number, I>[0];

type TMaybeNumberBoundaryOf = <I extends IDependencies[number]>(
    ...input: TCell<I>
) => TBoundaryDecoded<TMaybeNumber, I>;

type TMaybeTextBoundaryOf = <I extends IDependencies[number]>(
    ...input: TCell<I>
) => TBoundaryDecoded<TMaybeText, I>;

type TPhaseBoundaryOf = <I extends IDependencies[number]>(
    ...input: TCell<I>
) => TBoundaryDecoded<TTransferPhase, I>;

type TProgressDecodedWire<I extends IDependencies[number]> = [
    TMaybeTransferProgress,
    I,
];

type TProgressOf = <I extends IDependencies[number]>(
    ...input: TCell<I>
) => TProgressDecodedWire<I>;

type TProgressListenerDeps = [ISetState<TTransferProgresses>];

type TProgressEventInput = [
    IDependencies[number],
];

type TProgressListener<D extends TProgressListenerDeps> = <
    I extends TProgressEventInput,
>(...input: I) => TEffectResult<D, I>;

type TProgressListenerFor = <D extends TProgressListenerDeps>(
    ...deps: D
) => TProgressListener<D>;

type TProgressSubscribeDeps = [IProgressEventListener];

type TProgressSubscribeEffect<D extends TProgressSubscribeDeps> = [
    IEffectCallback,
    D,
];

type TProgressSubscribeEffectOf = <D extends TProgressSubscribeDeps>(
    ...deps: D
) => TProgressSubscribeEffect<D>;

type TAvailabilityReplyDeps = [
    ISetState<TDeviceSummaries>,
];

type TAvailabilityReplyHandler<D extends TAvailabilityReplyDeps> = <
    Q extends TCell<number>,
    S extends TDeviceSummary,
>(...reply: TCell<TAvailabilityReply<Q, S>>) => TEffectResult<
    D,
    TCell<TAvailabilityReply<Q, S>>
>;

type TAvailabilityReplyHandlerFor = <D extends TAvailabilityReplyDeps>(
    ...deps: D
) => TAvailabilityReplyHandler<D>;

type TAvailabilityStartDeps = [
    TAvailabilityReplyHandler<TAvailabilityReplyDeps>,
];

type TAvailabilityStart<D extends TAvailabilityStartDeps> = <
    S extends TDeviceSummary,
>(...summary: TCell<S>) => TEffectResult<D, TCell<S>>;

type TAvailabilityStartFor = <D extends TAvailabilityStartDeps>(
    ...deps: D
) => TAvailabilityStart<D>;

type TAvailabilityRefreshDeps = [
    TDeviceSummaries,
    TAvailabilityStart<TAvailabilityStartDeps>,
];

type TConfiguredReplyDeps = [
    ISetState<TDeviceSummaries>,
    ISetState<TAppStatus>,
    TAvailabilityStart<TAvailabilityStartDeps>,
];

type TConfiguredReplyHandler<D extends TConfiguredReplyDeps> = <
    Q extends TConfiguredQuery,
    S extends TDeviceSummaries,
>(...reply: TCell<TConfiguredReply<Q, S>>) => TEffectResult<
    D,
    TCell<TConfiguredReply<Q, S>>
>;

type TConfiguredReplyHandlerFor = <D extends TConfiguredReplyDeps>(
    ...deps: D
) => TConfiguredReplyHandler<D>;

type TSummaryChoice<
    C extends TDeviceSummary,
    S extends TDeviceSummary,
> = C | S;

type TSummaryReplacement<S extends TDeviceSummary> = <
    C extends TDeviceSummary,
>(...current: TCell<C>) => TSummaryChoice<C, S>;

type TSummaryReplacementFor = <S extends TDeviceSummary>(
    ...replacement: TCell<S>
) => TSummaryReplacement<S>;

type TReplacedSummary<
    D extends TDeviceSummaries,
    S extends TDeviceSummary,
> = TSummaryChoice<D[number], S>;

type TReplaceSummary<S extends TDeviceSummary> = <
    D extends TDeviceSummaries,
>(
    ...devices: TCell<D>
) => TDeviceSummaryArray<TReplacedSummary<D, S>>;

type TReplaceSummaryFor = <S extends TDeviceSummary>(
    ...replacement: TCell<S>
) => TReplaceSummary<S>;

type TSubscribeDeps = [
    ISetState<TDeviceSummaries>,
    ISetState<TAppStatus>,
];

type TStartDeps = [
    ISetState<TAppStatus>,
    ISetState<TMaybeTransferResult>,
    ISetState<TMaybeText>,
    ISetState<TTransferProgresses>,
    TDeviceSummary,
];

type TControlDeps = [
    ISetState<TAppStatus>,
    ISetState<TMaybeTransferResult>,
    ISetState<TMaybeText>,
    TTransferProgresses,
    ISetState<TTransferProgresses>,
];

type TAppProperty = [string, IDependencies[number]];

type TAppPropertyKey<E extends TAppProperty> = E[0];

type TAppPropertyLookup<
    E extends TAppProperty,
    K extends TAppPropertyKey<E>,
> = [K, E[1]];

type TAppPropertyValue<
    E extends TAppProperty,
    K extends TAppPropertyKey<E>,
> = Extract<E, TAppPropertyLookup<E, K>>[1];

type TAppProps<E extends TAppProperty> = {
    [K in TAppPropertyKey<E>]: TAppPropertyValue<E, K>;
};

type TSummaryProperty<S extends TDeviceSummary> = ["summary", S];

type TStatusProperty<A extends TAppStatus> = ["status", A];

type TSetStatusProperty<S extends ISetState<TAppStatus>> = [
    "setStatus",
    S,
];

type TSetResultProperty<S extends ISetState<TMaybeTransferResult>> = [
    "setResult",
    S,
];

type TSetTitleProperty<S extends ISetState<TMaybeText>> = [
    "setTitle",
    S,
];

type TProgressesProperty<P extends TTransferProgresses> = [
    "progresses",
    P,
];

type TSetProgressesProperty<S extends ISetState<TTransferProgresses>> = [
    "setProgresses",
    S,
];

type TProgressProperty<P extends TMaybeTransferProgress> = [
    "progress",
    P,
];

type TDevicesProperty<D extends TDeviceSummaries> = ["devices", D];

type TDisabledProperty<D extends TTruth> = ["disabled", D];

type TStartProperty<S extends TEffectWire<TStartDeps>> = ["start", S];

type TResultProperty<R extends TMaybeTransferResult> = ["result", R];

type TTitleProperty<T extends TMaybeText> = ["title", T];

type TErrorProperty<E extends TMaybeText> = ["error", E];

type TSetIdentityProperty<S extends ISetState<TMaybeIdentity>> = [
    "setIdentity",
    S,
];

type TLoginProps = TAppProps<
    TSetIdentityProperty<ISetState<TMaybeIdentity>>
>;

type TLogin = IComponent<TLoginProps>;

type TLoginErrorProps = TAppProps<TErrorProperty<TMaybeText>>;

type TLoginError = IComponent<TLoginErrorProps>;

type TLoginViewState = [
    TTextState,
    TTextState,
    TTruthState,
    TMaybeTextState,
    TSubmitHandler<TSubmitDeps>,
    TEditHandler<TEditDeps>,
    TEditHandler<TEditDeps>,
];

type TLoginViewProperty<S extends TLoginViewState> = ["state", S];

type TLoginViewProps = TAppProps<TLoginViewProperty<TLoginViewState>>;

type TLoginViewComponent = IComponent<TLoginViewProps>;

type TDeviceControlProperties<
    D extends TControlDeps,
    S extends TDeviceSummary,
> =
    | TSummaryProperty<S>
    | TSetStatusProperty<D[0]>
    | TSetResultProperty<D[1]>
    | TSetTitleProperty<D[2]>
    | TProgressProperty<TMaybeTransferProgress>
    | TSetProgressesProperty<D[4]>;

type TDeviceControlProps<
    D extends TControlDeps,
    S extends TDeviceSummary,
> = TAppProps<TDeviceControlProperties<D, S>>;

type TDeviceControl = IComponent<
    TDeviceControlProps<TControlDeps, TDeviceSummary>
>;

type TDeviceActionProperties =
    | TSummaryProperty<TDeviceSummary>
    | TDisabledProperty<TTruth>
    | TStartProperty<TEffectWire<TStartDeps>>;

type TDeviceActionProps = TAppProps<TDeviceActionProperties>;

type TDeviceAction = IComponent<TDeviceActionProps>;

type TDeviceControlElement<
    D extends TControlDeps,
    S extends TDeviceSummary,
> = IElement<TDeviceControlProps<D, S>>;

type TDeviceControlRenderer<D extends TControlDeps> = <
    S extends TDeviceSummary,
>(...summary: TCell<S>) => TDeviceControlElement<D, S>;

type TDeviceControlFor = <D extends TControlDeps>(
    ...deps: D
) => TDeviceControlRenderer<D>;

type TDeviceElements = Array<IAnyElement>;

type TDeviceRowStyles = [IStyle, IStyle];

type TDeviceControlsProperties<
    D extends TDeviceSummaries,
    C extends TControlDeps,
> =
    | TDevicesProperty<D>
    | TSetStatusProperty<C[0]>
    | TSetResultProperty<C[1]>
    | TSetTitleProperty<C[2]>
    | TProgressesProperty<C[3]>
    | TSetProgressesProperty<C[4]>;

type TDeviceControlsProps = TAppProps<
    TDeviceControlsProperties<TDeviceSummaries, TControlDeps>
>;

type TDeviceControls = IComponent<TDeviceControlsProps>;

type TSummaryProps = TAppProps<TSummaryProperty<TDeviceSummary>>;

type TSummaryComponent = IComponent<TSummaryProps>;

type TResultProps = TAppProps<TResultProperty<TTransferResult>>;

type TResultComponent = IComponent<TResultProps>;

type TStatusResultProperties =
    | TStatusProperty<TAppStatus>
    | TResultProperty<TMaybeTransferResult>;

type TStatusResultProps = TAppProps<TStatusResultProperties>;

type TStatusResultComponent = IComponent<TStatusResultProps>;

type TTransferStatusProperties =
    | TStatusResultProperties
    | TTitleProperty<TMaybeText>;

type TTransferStatusProps = TAppProps<TTransferStatusProperties>;

type TTransferStatus = IComponent<TTransferStatusProps>;

type TTransferProgressProps = TAppProps<
    TProgressProperty<TMaybeTransferProgress>
>;

type TTransferProgressComponent = IComponent<TTransferProgressProps>;

type TTransferProgressValueProps = TAppProps<
    TProgressProperty<TTransferProgress>
>;

type TTransferProgressValueComponent = IComponent<
    TTransferProgressValueProps
>;

type TProgressActive = (
    ...progress: TCell<TMaybeTransferProgress>
) => TTruth;

type TInitialProgressWire<S extends TDeviceSummary> = [
    TTransferProgress,
    S,
];

type TInitialProgressOf = <S extends TDeviceSummary>(
    ...summary: TCell<S>
) => TInitialProgressWire<S>;

type TNumberTextWire<N extends number> = [string, N];

type TByteUnit = "B" | "KB" | "MB" | "GB";

type TBytePrecision = 0 | 1;

type TByteScale = [number, TByteUnit, TBytePrecision];

type TByteScaleBytes = [1, "B", 0];

type TByteScaleKilobytes = [1_000, "KB", 1];

type TByteScaleMegabytes = [1_000_000, "MB", 1];

type TByteScaleGigabytes = [1_000_000_000, "GB", 1];

type TByteScales = [
    TByteScaleBytes,
    TByteScaleKilobytes,
    TByteScaleMegabytes,
    TByteScaleGigabytes,
];

type TByteScaleFoldState<N extends number> = [N, TByteScale];

type TByteScaleFoldStep<N extends number> = [
    TByteScaleFoldState<N>,
    TByteScale,
];

type TByteScaleFold = <N extends number>(
    ...step: TByteScaleFoldStep<N>
) => TByteScaleFoldState<N>;

type TByteScaleWire<N extends number> = [TByteScale, N];

type TByteScaleOf = <N extends number>(
    ...value: TCell<N>
) => TByteScaleWire<N>;

type TScaledByteInput<
    N extends number,
    S extends TByteScale,
> = [N, S];

type TScaledByteWire<
    N extends number,
    S extends TByteScale,
> = [number, N, S];

type TScaledByteOf = <N extends number, S extends TByteScale>(
    ...input: TScaledByteInput<N, S>
) => TScaledByteWire<N, S>;

type TByteText = `${string} ${TByteUnit}`;

type TByteTextWire<N extends number> = [TByteText, N, TByteScale];

type TByteTextOf = <N extends number>(
    ...value: TCell<N>
) => TByteTextWire<N>;

type TEtaSeconds = `${number} s`;

type TEtaText = "--" | TEtaSeconds;

type TMaybeNumberTextWire<N extends TMaybeNumber> = [TEtaText, N];

type TMaybeNumberTextOf = <N extends TMaybeNumber>(
    ...value: TCell<N>
) => TMaybeNumberTextWire<N>;

type TStatusState = [TAppStatus, ISetState<TAppStatus>];

type TResultState = [
    TMaybeTransferResult,
    ISetState<TMaybeTransferResult>,
];

type TDevicesState = [
    TDeviceSummaries,
    ISetState<TDeviceSummaries>,
];

type TMaybeTextState = [TMaybeText, ISetState<TMaybeText>];

type TIdentityState = [
    TMaybeIdentity,
    ISetState<TMaybeIdentity>,
];

type TTextState = [string, ISetState<string>];

type TTruthState = [TTruth, ISetState<TTruth>];

type TProgressState = [
    TTransferProgresses,
    ISetState<TTransferProgresses>,
];

type TAppViewState = [
    TStatusState,
    TResultState,
    TDevicesState,
    TMaybeTextState,
    TProgressState,
    IChildrenProps["children"],
];

type TAppViewProperty<S extends TAppViewState> = ["state", S];

type TAppViewProps = TAppProps<TAppViewProperty<TAppViewState>>;

type TAppView = IComponent<TAppViewProps>;

type TBodyCss = "body{margin:0}";

type TAutoMargin = "0 auto";

type TMaxWidth = 960;

type TMinHeight = "100vh";

type TResponsivePadding = "clamp(18px, 4vw, 48px)";

type TMaybeTransferPhase = TTransferPhase | null;

type TTransferPhaseEntry = [TTransferPhase, TTransferPhase];

type TTransferPhaseEntries = Array<TTransferPhaseEntry>;

type TMaybeTransferPhaseEntry = TTransferPhaseEntry | null;

type TPhaseEntryAtWire<N extends number> = [
    TMaybeTransferPhaseEntry,
    N,
];

type TPhaseEntryAt = <N extends number>(
    ...index: TCell<N>
) => TPhaseEntryAtWire<N>;

type TAvailabilityRefresh = [
    TMillisecondsPerSecond,
    "availability",
];

export type {
    TAppStatus,
    TAppView,
    TAppViewProps,
    TAppViewState,
    TAutoMargin,
    TBodyCss,
    TBytePrecision,
    TByteScale,
    TByteScaleBytes,
    TByteScaleFold,
    TByteScaleFoldState,
    TByteScaleFoldStep,
    TByteScaleGigabytes,
    TByteScaleKilobytes,
    TByteScaleMegabytes,
    TByteScaleOf,
    TByteScaleWire,
    TByteScales,
    TByteText,
    TByteTextOf,
    TByteTextWire,
    TByteUnit,
    TBoundaryDecoded,
    TArrayBoundaryOf,
    TArrayBoundaryWire,
    TAvailabilityReplyDeps,
    TAvailabilityRefresh,
    TAvailabilityRefreshDeps,
    TAvailabilityReplyHandler,
    TAvailabilityReplyHandlerFor,
    TAvailabilityStart,
    TAvailabilityStartDeps,
    TAvailabilityStartFor,
    TConfiguredReplyDeps,
    TConfiguredReplyHandler,
    TConfiguredReplyHandlerFor,
    TControlDeps,
    TDeviceControl,
    TDeviceAction,
    TDeviceActionProperties,
    TDeviceActionProps,
    TDeviceControlElement,
    TDeviceControlFor,
    TDeviceControlProps,
    TDeviceControlRenderer,
    TDeviceControls,
    TDeviceControlsProps,
    TDeviceElements,
    TDeviceRowStyles,
    TDevicesState,
    TDisabledProperty,
    TEditHandler,
    TEditHandlerFor,
    TEditDeps,
    TMaxWidth,
    TIdentityState,
    TLogin,
    TLoginDeps,
    TLoginError,
    TLoginErrorProps,
    TLoginReplyDeps,
    TLoginReplyHandler,
    TLoginReplyHandlerFor,
    TLoginViewComponent,
    TLoginViewProps,
    TLoginViewState,
    TMaybeIdentity,
    TMaybeText,
    TMaybeTextState,
    TMaybeNumberBoundaryOf,
    TMaybeTextBoundaryOf,
    TMinHeight,
    TResultComponent,
    TReplaceSummaryFor,
    TReplaceSummary,
    TResponsivePadding,
    TReplacedSummary,
    TResultReplyDeps,
    TResultReplyHandler,
    TResultReplyHandlerFor,
    TResultState,
    TNumberBoundaryOf,
    TNumberBoundaryValue,
    TPhaseBoundaryOf,
    TProgressChoice,
    TProgressDecodedWire,
    TProgressListenerDeps,
    TProgressListener,
    TProgressListenerFor,
    TProgressEventInput,
    TProgressOf,
    TProgressActive,
    TProgressesProperty,
    TProgressProperty,
    TProgressState,
    TProgressReplacement,
    TProgressReplacementFor,
    TProgressMatchInput,
    TProgressMatches,
    TProgressSubscribeDeps,
    TProgressSubscribeEffect,
    TProgressSubscribeEffectOf,
    TSetProgressesProperty,
    TReplaceProgress,
    TReplaceProgressFor,
    TReplacedProgress,
    TStartDeps,
    TStartProperty,
    TStatusResultComponent,
    TStatusResultProps,
    TStatusState,
    TSubmitDeps,
    TSubmitHandler,
    TSubmitHandlerFor,
    TSubscribeDeps,
    TSummaryComponent,
    TSummaryChoice,
    TSummaryProps,
    TSummaryReplacement,
    TSummaryReplacementFor,
    TTextState,
    TTransferStatus,
    TTransferStatusProps,
    TTransferProgressComponent,
    TTransferProgressProps,
    TTransferProgressValueComponent,
    TTransferProgressValueProps,
    TTransferPhaseEntries,
    TTransferPhaseEntry,
    TMaybeTransferPhaseEntry,
    TMaybeTransferPhase,
    TPhaseEntryAt,
    TPhaseEntryAtWire,
    TInitialProgressOf,
    TInitialProgressWire,
    TNumberTextWire,
    TScaledByteInput,
    TScaledByteOf,
    TScaledByteWire,
    TMaybeNumberTextOf,
    TMaybeNumberTextWire,
    TEtaText,
    TEtaSeconds,
    TTruthState,
};
