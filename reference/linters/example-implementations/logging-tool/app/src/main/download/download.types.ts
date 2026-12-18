import type {
    IAsyncPromise,
    IDependencies,
    TCell,
    TEffectResult,
    TEffectSink,
    TEffectWire,
    TFailure,
    TMaybeText,
    TMaybeNumber,
    TSuccess,
    TTextPair,
    TTransferPhase,
    TTransferProgress,
    TTransferResult,
    TTruth,
} from "../../shared/contracts/contracts.js";
import type {
    TConfigSource,
    TDeviceConfig,
} from "../settings/settings.types.js";
import type {
    IClock,
    IFtpClient,
    IFtpFileInfo,
    IFtpProgressInfo,
    IFtpResponse,
    IReason,
    ISftpClient,
    ISftpFileInfo,
    ISftpFileStats,
    ISftpTransferOptions,
} from "./download.interfaces.js";

type TRunStem = "run-";

type TProgressInterval = 250;

type TManifestFile = [string, string, number];

type TManifestFiles = Array<TManifestFile>;

type TManifest = [TManifestFiles, number];

type TRemoteKind = "file" | "directory";

type TRemoteEntry = [TRemoteKind, string, number];

type TRemoteEntries = Array<TRemoteEntry>;

type TSftpListing = Array<ISftpFileInfo>;

type TFtpListing = Array<IFtpFileInfo>;

type TRemoteListing = TSftpListing | TFtpListing;

type TSftpEntryProbe = (
    ...entry: TCell<ISftpFileInfo>
) => boolean;

type TFtpEntryProbe = (
    ...entry: TCell<IFtpFileInfo>
) => boolean;

type TRemoteEntryOf<E extends ISftpFileInfo | IFtpFileInfo> = [
    TRemoteKind,
    E["name"],
    E["size"],
];

type TSftpEntryOf = <E extends ISftpFileInfo>(
    ...entry: TCell<E>
) => TRemoteEntryOf<E>;

type TFtpEntryOf = <E extends IFtpFileInfo>(
    ...entry: TCell<E>
) => TRemoteEntryOf<E>;

type TProtocolClient = ISftpClient | IFtpClient;

type TRemoteListDeps = [TProtocolClient, string];

type TRemoteListResult<
    D extends TRemoteListDeps,
    L extends TRemoteListing,
> = [
    TRemoteEntries,
    D,
    L,
];

type TRemoteList = <D extends TRemoteListDeps>(
    ...deps: D
) => IAsyncPromise<TRemoteListResult<D, TRemoteListing>>;

type TSftpListReply<D extends TRemoteListDeps> = <L extends TSftpListing>(
    ...listed: TCell<L>
) => TRemoteListResult<D, L>;

type TSftpListReplyFor = <D extends TRemoteListDeps>(
    ...deps: D
) => TSftpListReply<D>;

type TFtpListReply<D extends TRemoteListDeps> = <L extends TFtpListing>(
    ...listed: TCell<L>
) => TRemoteListResult<D, L>;

type TFtpListReplyFor = <D extends TRemoteListDeps>(
    ...deps: D
) => TFtpListReply<D>;

type TRemoteSizeBoundary = ISftpFileStats | number;

type TRemoteSizeResult<
    D extends TRemoteListDeps,
    S extends TRemoteSizeBoundary,
> = [number, D, S];

type TRemoteSize = <D extends TRemoteListDeps>(
    ...deps: D
) => IAsyncPromise<TRemoteSizeResult<D, TRemoteSizeBoundary>>;

type TSftpSizeReply<D extends TRemoteListDeps> = <S extends ISftpFileStats>(
    ...stats: TCell<S>
) => TRemoteSizeResult<D, S>;

type TSftpSizeReplyFor = <D extends TRemoteListDeps>(
    ...deps: D
) => TSftpSizeReply<D>;

type TFtpSizeReply<D extends TRemoteListDeps> = <S extends number>(
    ...size: TCell<S>
) => TRemoteSizeResult<D, S>;

type TFtpSizeReplyFor = <D extends TRemoteListDeps>(
    ...deps: D
) => TFtpSizeReply<D>;

type TDirectoryManifestDeps = [TProtocolClient, string, string];

type TDirectoryManifestResult<
    D extends TDirectoryManifestDeps,
    F extends TManifestFiles,
> = [
    F,
    D,
];

type TDirectoryManifest = <D extends TDirectoryManifestDeps>(
    ...deps: D
) => IAsyncPromise<TDirectoryManifestResult<D, TManifestFiles>>;

type TEntryBoundary =
    | TDirectoryManifestResult<TDirectoryManifestDeps, TManifestFiles>
    | null;

type TEntryManifestResult<
    D extends TDirectoryManifestDeps,
    E extends TRemoteEntry,
    R extends TEntryBoundary,
> = [
    TManifestFiles,
    D,
    E,
    R,
];

type TEntryManifest<D extends TDirectoryManifestDeps> = <
    E extends TRemoteEntry,
>(...entry: TCell<E>) => IAsyncPromise<TEntryManifestResult<
    D,
    E,
    TEntryBoundary
>>;

type TEntryManifestFor = <D extends TDirectoryManifestDeps>(
    ...deps: D
) => TEntryManifest<D>;

type TEntryManifestPromiseFor<
    D extends TDirectoryManifestDeps,
    E extends TRemoteEntry,
    R extends TEntryBoundary,
> = IAsyncPromise<TEntryManifestResult<D, E, R>>;

type TEntryManifestNextDeps<
    D extends TDirectoryManifestDeps,
    E extends TRemoteEntry,
> = [D, E];

type TEntryManifestAppendResult<
    D extends TDirectoryManifestDeps,
    E extends TRemoteEntry,
    F extends TManifestFiles,
    R extends TEntryBoundary,
> = [TManifestFiles, D, E, F, R];

type TEntryManifestAppendReply<
    D extends TDirectoryManifestDeps,
    E extends TRemoteEntry,
    F extends TManifestFiles,
> = <R extends TEntryBoundary>(
    ...result: TCell<TEntryManifestResult<D, E, R>>
) => TEntryManifestAppendResult<D, E, F, R>;

type TEntryManifestAppendReplyDeps<
    D extends TDirectoryManifestDeps,
    E extends TRemoteEntry,
    F extends TManifestFiles,
> = [D, E, F];

type TEntryManifestAppendReplyFor = <
    D extends TDirectoryManifestDeps,
    E extends TRemoteEntry,
    F extends TManifestFiles,
>(...deps: TEntryManifestAppendReplyDeps<D, E, F>) =>
TEntryManifestAppendReply<D, E, F>;

type TEntryManifestNext<
    D extends TDirectoryManifestDeps,
    E extends TRemoteEntry,
> = <F extends TManifestFiles>(
    ...files: TCell<F>
) => IAsyncPromise<TEntryManifestAppendResult<
    D,
    E,
    F,
    TEntryBoundary
>>;

type TEntryManifestNextFor = <
    D extends TDirectoryManifestDeps,
    E extends TRemoteEntry,
>(...deps: TEntryManifestNextDeps<D, E>) => TEntryManifestNext<D, E>;

type TEntryManifestAppendSelect = <
    D extends TDirectoryManifestDeps,
    E extends TRemoteEntry,
    F extends TManifestFiles,
    R extends TEntryBoundary,
>(...result: TCell<TEntryManifestAppendResult<D, E, F, R>>) =>
TEntryManifestAppendResult<D, E, F, R>[0];

type TEntryManifestFoldState<D extends TDirectoryManifestDeps> = [
    IAsyncPromise<TManifestFiles>,
    D,
];

type TEntryManifestFoldStep<D extends TDirectoryManifestDeps> = [
    TEntryManifestFoldState<D>,
    TRemoteEntry,
];

type TEntryManifestFold<D extends TDirectoryManifestDeps> = (
    ...step: TEntryManifestFoldStep<D>
) => TEntryManifestFoldState<D>;

type TEntryManifestFoldFor = <D extends TDirectoryManifestDeps>(
    ...deps: D
) => TEntryManifestFold<D>;

type TDirectoryFilesReply<D extends TDirectoryManifestDeps> = <
    F extends TManifestFiles,
>(...files: TCell<F>) => TDirectoryManifestResult<D, F>;

type TDirectoryFilesReplyFor = <D extends TDirectoryManifestDeps>(
    ...deps: D
) => TDirectoryFilesReply<D>;

type TDirectoryListGate<D extends TDirectoryManifestDeps> = [
    TRemoteListResult<TRemoteListDeps, TRemoteListing>,
    D,
];

type TDirectoryListPromises<D extends TDirectoryManifestDeps> = [
    IAsyncPromise<TRemoteListResult<TRemoteListDeps, TRemoteListing>>,
    IAsyncPromise<D>,
];

type TDirectoryListReply<D extends TDirectoryManifestDeps> = (
    ...listed: TCell<TDirectoryListGate<D>>
) => IAsyncPromise<TDirectoryManifestResult<D, TManifestFiles>>;

type TDirectoryListReplyFor = <D extends TDirectoryManifestDeps>(
    ...deps: D
) => TDirectoryListReply<D>;

type TDirectoryEntryReplyDeps<
    D extends TDirectoryManifestDeps,
    E extends TRemoteEntry,
> = [
    D,
    E,
];

type TDirectoryEntryReply<
    D extends TDirectoryManifestDeps,
    E extends TRemoteEntry,
> = <R extends TDirectoryManifestResult<
    TDirectoryManifestDeps,
    TManifestFiles
>>(
    ...result: TCell<R>
) => TEntryManifestResult<
    D,
    E,
    R
>;

type TDirectoryEntryReplyFor = <
    D extends TDirectoryManifestDeps,
    E extends TRemoteEntry,
>(...deps: TDirectoryEntryReplyDeps<D, E>) => TDirectoryEntryReply<D, E>;

type TSourceManifestDeps = [TProtocolClient, TConfigSource, string];

type TSourceBoundary =
    | TDirectoryManifestResult<TDirectoryManifestDeps, TManifestFiles>
    | TRemoteSizeResult<TRemoteListDeps, TRemoteSizeBoundary>;

type TSourceManifestResult<
    D extends TSourceManifestDeps,
    R extends TSourceBoundary,
> = [
    TManifestFiles,
    D,
    R,
];

type TSourceManifest = <D extends TSourceManifestDeps>(
    ...deps: D
) => IAsyncPromise<TSourceManifestResult<D, TSourceBoundary>>;

type TSourceDirectoryReply<D extends TSourceManifestDeps> = <
    R extends TDirectoryManifestResult<
        TDirectoryManifestDeps,
        TManifestFiles
    >,
>(...result: TCell<R>) => TSourceManifestResult<D, R>;

type TSourceDirectoryReplyFor = <D extends TSourceManifestDeps>(
    ...deps: D
) => TSourceDirectoryReply<D>;

type TSourceSizeReply<D extends TSourceManifestDeps> = <
    R extends TRemoteSizeResult<TRemoteListDeps, TRemoteSizeBoundary>,
>(...result: TCell<R>) => TSourceManifestResult<D, R>;

type TSourceSizeReplyFor = <D extends TSourceManifestDeps>(
    ...deps: D
) => TSourceSizeReply<D>;

type TSourceManifestPromiseFor<
    D extends TSourceManifestDeps,
    R extends TSourceBoundary,
> = IAsyncPromise<TSourceManifestResult<D, R>>;

type TSourceManifestResults = Array<
    TSourceManifestResult<TSourceManifestDeps, TSourceBoundary>
>;

type TSourceFiles = <
    D extends TSourceManifestDeps,
    R extends TSourceBoundary,
>(...result: TCell<TSourceManifestResult<D, R>>) =>
TSourceManifestResult<D, R>[0];

type TByteFoldStep = [number, TManifestFile];

type TByteFold = (...step: TByteFoldStep) => number;

type TManifestPartsDeps = [TDeviceConfig, TProtocolClient, string];

type TManifestSourceDeps<
    D extends TManifestPartsDeps,
    S extends TConfigSource,
> = [D[1], S, D[2]];

type TSourceManifestNextDeps<
    D extends TManifestPartsDeps,
    S extends TConfigSource,
> = [D, S];

type TSourceManifestAppendResult<
    D extends TManifestPartsDeps,
    S extends TConfigSource,
    P extends TSourceManifestResults,
    R extends TSourceBoundary,
> = [TSourceManifestResults, D, S, P, R];

type TSourceManifestAppendReply<
    D extends TManifestPartsDeps,
    S extends TConfigSource,
    P extends TSourceManifestResults,
> = <R extends TSourceBoundary>(
    ...result: TCell<TSourceManifestResult<TManifestSourceDeps<D, S>, R>>
) => TSourceManifestAppendResult<D, S, P, R>;

type TSourceManifestAppendReplyDeps<
    D extends TManifestPartsDeps,
    S extends TConfigSource,
    P extends TSourceManifestResults,
> = [D, S, P];

type TSourceManifestAppendReplyFor = <
    D extends TManifestPartsDeps,
    S extends TConfigSource,
    P extends TSourceManifestResults,
>(...deps: TSourceManifestAppendReplyDeps<D, S, P>) =>
TSourceManifestAppendReply<D, S, P>;

type TSourceManifestNext<
    D extends TManifestPartsDeps,
    S extends TConfigSource,
> = <P extends TSourceManifestResults>(
    ...results: TCell<P>
) => IAsyncPromise<TSourceManifestAppendResult<
    D,
    S,
    P,
    TSourceBoundary
>>;

type TSourceManifestNextFor = <
    D extends TManifestPartsDeps,
    S extends TConfigSource,
>(...deps: TSourceManifestNextDeps<D, S>) => TSourceManifestNext<D, S>;

type TSourceManifestAppendSelect = <
    D extends TManifestPartsDeps,
    S extends TConfigSource,
    P extends TSourceManifestResults,
    R extends TSourceBoundary,
>(...result: TCell<TSourceManifestAppendResult<D, S, P, R>>) =>
TSourceManifestAppendResult<D, S, P, R>[0];

type TSourceManifestFoldState<D extends TManifestPartsDeps> = [
    IAsyncPromise<TSourceManifestResults>,
    D,
];

type TSourceManifestFoldStep<D extends TManifestPartsDeps> = [
    TSourceManifestFoldState<D>,
    TConfigSource,
];

type TSourceManifestFold<D extends TManifestPartsDeps> = (
    ...step: TSourceManifestFoldStep<D>
) => TSourceManifestFoldState<D>;

type TSourceManifestFoldFor = <D extends TManifestPartsDeps>(
    ...deps: D
) => TSourceManifestFold<D>;

type TManifestPartsResult<
    D extends TManifestPartsDeps,
    P extends TSourceManifestResults,
> = [TManifest, D, P];

type TManifestParts<D extends TManifestPartsDeps> = <
    P extends TSourceManifestResults,
>(...parts: TCell<P>) => TManifestPartsResult<D, P>;

type TManifestPartsFor = <D extends TManifestPartsDeps>(
    ...deps: D
) => TManifestParts<D>;

type TManifestOf = <D extends TManifestPartsDeps>(
    ...deps: D
) => IAsyncPromise<TManifestPartsResult<D, TSourceManifestResults>>;

type TProgressSink<D extends IDependencies> = TEffectSink<
    D,
    TCell<TTransferProgress>
>;

type TProgressSinkWire<D extends IDependencies> = [
    TProgressSink<D>,
    D,
];

type TProgressState = [
    number,
    number,
    number,
    number,
    number,
    number,
    number,
];

type TProgressInput = [
    TTransferPhase,
    TMaybeText,
    number,
    TTruth,
];

type TProgressDeps<D extends IDependencies> = [
    TProgressState,
    TProgressSinkWire<D>,
    IClock,
];

type TProgressReporter<D extends IDependencies> = <I extends TProgressInput>(
    ...input: I
) => TEffectResult<TProgressDeps<D>, I>;

type TProgressReporterFor = <D extends IDependencies>(
    ...deps: TProgressDeps<D>
) => TProgressReporter<D>;

type TProgressOfDeps = [TProgressState, TProgressInput, number];

type TProgressOfResult<D extends TProgressOfDeps> = [
    D[0][0],
    D[1][0],
    number,
    number,
    number,
    number,
    D[1][1],
    number,
    TMaybeNumber,
];

type TProgressOf = <D extends TProgressOfDeps>(
    ...deps: D
) => TProgressOfResult<D>;

type TSpeedOf = (
    ...deps: TProgressOfDeps
) => TTransferProgress[7];

type TProgressMeasures = ["speed", number, number, number];

type TProgressDueDeps = [TProgressInput, TProgressState[6], number];

type TProgressDue = (...deps: TProgressDueDeps) => TTruth;

type TProgressTiming = ["timing", number, number];

type TFileProgressDeps<D extends IDependencies> = [
    TProgressReporter<D>,
    TManifestFile,
];

type TSftpStepInput = [number, number, number];

type TSftpStep<D extends IDependencies> = <I extends TSftpStepInput>(
    ...input: I
) => TEffectResult<TFileProgressDeps<D>, I>;

type TSftpStepFor = <D extends IDependencies>(
    ...deps: TFileProgressDeps<D>
) => TSftpStep<D>;

type TFtpProgress<D extends IDependencies> = <I extends IFtpProgressInfo>(
    ...input: TCell<I>
) => TEffectResult<TFileProgressDeps<D>, TCell<I>>;

type TFtpProgressFor = <D extends IDependencies>(
    ...deps: TFileProgressDeps<D>
) => TFtpProgress<D>;

type TPrepareFile = <F extends TManifestFile>(
    ...file: TCell<F>
) => F;

type TSftpTransferOptionsWire<S extends TSftpStep<IDependencies>> = [
    ISftpTransferOptions,
    S,
];

type TSftpTransferOptionsOf = <S extends TSftpStep<IDependencies>>(
    ...step: TCell<S>
) => TSftpTransferOptionsWire<S>;

type TProtocolTransferResult = string | IFtpResponse;

type TTransferGate<V extends number> = [
    TProtocolTransferResult,
    V,
];

type TTransferGatePromises<V extends number> = [
    IAsyncPromise<TProtocolTransferResult>,
    IAsyncPromise<V>,
];

type TTransferGateSelect = <G extends TTransferGate<number>>(
    ...gate: TCell<G>
) => G[1];

type TGateTransferDeps<V extends number> = [
    IAsyncPromise<TProtocolTransferResult>,
    V,
];

type TGateTransfer = <V extends number>(
    ...deps: TGateTransferDeps<V>
) => IAsyncPromise<V>;

type TSftpTransferDeps<D extends IDependencies> = [
    ISftpClient,
    TManifestFile,
    TProgressReporter<D>,
    TProgressState,
];

type TFtpTransferDeps<D extends IDependencies> = [
    IFtpClient,
    TManifestFile,
    TProgressReporter<D>,
    TProgressState,
];

type TTransfer<D extends IDependencies> = <N extends number>(
    ...completed: TCell<N>
) => IAsyncPromise<TEffectResult<D, TCell<N>>>;

type TAnyTransfer = TTransfer<TAnyTransferDeps>;

type TAsyncCount = IAsyncPromise<number>;

type TTransferEffectPromise<D extends IDependencies> = IAsyncPromise<
    TEffectResult<D, TCell<number>>
>;

type TSftpTransferFor = <G extends TSftpTransferDeps<IDependencies>>(
    ...deps: G
) => TTransfer<G>;

type TFtpTransferFor = <G extends TFtpTransferDeps<IDependencies>>(
    ...deps: G
) => TTransfer<G>;

type TFtpProgressStopDeps = TCell<IFtpClient>;

type TAnyTransferDeps = [
    TProtocolClient,
    TManifestFile,
    TProgressReporter<IDependencies>,
    TProgressState,
];

type TTransferComplete<D extends TAnyTransferDeps> = <N extends number>(
    ...count: TCell<N>
) => TEffectResult<D, TCell<N>>;

type TTransferCompleteFor = <D extends TAnyTransferDeps>(
    ...deps: D
) => TTransferComplete<D>;

type TTransferCountResult = TEffectResult<IDependencies, TCell<number>>;

type TTransferCountSelect = <R extends TTransferCountResult>(
    ...result: TCell<R>
) => R[1][0];

type TIncrement = (...count: TCell<number>) => number;

type TTransferFoldDeps<D extends IDependencies> = [
    TProtocolClient,
    TProgressReporter<D>,
    TProgressState,
];

type TTransferFoldState<D extends IDependencies> = [
    IAsyncPromise<number>,
    TTransferFoldDeps<D>,
];

type TTransferFoldStep<D extends IDependencies> = [
    TTransferFoldState<D>,
    TManifestFile,
];

type TTransferFold<D extends IDependencies> = (
    ...step: TTransferFoldStep<D>
) => TTransferFoldState<D>;

type TTransferFoldFor = <D extends IDependencies>(
    ...deps: TTransferFoldDeps<D>
) => TTransferFold<D>;

type TConnectedRunInput<D extends IDependencies> = [
    string,
    number,
    TProgressSinkWire<D>,
];

type TAnyManifestPartsResult = TManifestPartsResult<
    TManifestPartsDeps,
    TSourceManifestResults
>;

type TConnectedRunResult<
    C extends TDeviceConfig,
    D extends IDependencies,
    M extends TAnyManifestPartsResult,
    N extends number,
> = [N, C, TConnectedRunInput<D>, M];

type TConnectedRun<C extends TDeviceConfig> = <D extends IDependencies>(
    ...run: TConnectedRunInput<D>
) => IAsyncPromise<TConnectedRunResult<
    C,
    D,
    TAnyManifestPartsResult,
    number
>>;

type TConnectedRunPromise<
    C extends TDeviceConfig,
    D extends IDependencies,
> = IAsyncPromise<TConnectedRunResult<
    C,
    D,
    TAnyManifestPartsResult,
    number
>>;

type TConnectedResultDeps<
    C extends TDeviceConfig,
    D extends IDependencies,
    M extends TAnyManifestPartsResult,
> = [C, TConnectedRunInput<D>, TProgressReporter<D>, M];

type TConnectedResultReply<
    C extends TDeviceConfig,
    D extends IDependencies,
    M extends TAnyManifestPartsResult,
> = <N extends number>(
    ...count: TCell<N>
) => TConnectedRunResult<C, D, M, N>;

type TConnectedResultReplyFor = <
    C extends TDeviceConfig,
    D extends IDependencies,
    M extends TAnyManifestPartsResult,
>(...deps: TConnectedResultDeps<C, D, M>) => TConnectedResultReply<C, D, M>;

type TManifestPreparedDeps<
    C extends TDeviceConfig,
    D extends IDependencies,
> = [
    C,
    TProtocolClient,
    TConnectedRunInput<D>,
    TProgressState,
    TProgressReporter<D>,
];

type TManifestPrepared<
    C extends TDeviceConfig,
    D extends IDependencies,
> = <M extends TAnyManifestPartsResult>(
    ...manifest: TCell<M>
) => IAsyncPromise<TConnectedRunResult<C, D, M, number>>;

type TManifestPreparedFor = <
    C extends TDeviceConfig,
    D extends IDependencies,
>(...deps: TManifestPreparedDeps<C, D>) => TManifestPrepared<C, D>;

type TConnectedRunFor = <C extends TDeviceConfig>(
    ...deps: TSessionDeps<C>
) => TConnectedRun<C>;

type TDeviceCloseWire =
    | TEffectWire<TCell<ISftpClient>>
    | TEffectWire<TCell<IFtpClient>>;

type TConnectionHealth = TCell<TTruth>;

type TLiveDeviceSession<C extends TDeviceConfig> = [
    C,
    TConnectedRun<C>,
    TDeviceCloseWire,
    TConnectionHealth,
];

type TDeviceSession<C extends TDeviceConfig> = TLiveDeviceSession<C>;

type TSftpSessionDeps<C extends TDeviceConfig> = [C, ISftpClient];

type TFtpSessionDeps<C extends TDeviceConfig> = [C, IFtpClient];

type TConnectionWatchDeps = [TProtocolClient, VoidFunction];

type TSessionDeps<C extends TDeviceConfig> = [C, TProtocolClient];

type TSessionArmResult<
    D extends TSessionDeps<TDeviceConfig>,
    E extends IDependencies[number],
> = [TDeviceSession<D[0]>, E];

type TSessionArm<D extends TSessionDeps<TDeviceConfig>> = <
    E extends IDependencies[number],
>(...connected: TCell<E>) => TSessionArmResult<D, E>;

type TSessionArmFor = <D extends TSessionDeps<TDeviceConfig>>(
    ...deps: D
) => TSessionArm<D>;

type TSelectSession = <D extends TSessionDeps<TDeviceConfig>>(
    ...result: TCell<TSessionArmResult<D, IDependencies[number]>>
) => TDeviceSession<D[0]>;

type TDeviceAccess<C extends TDeviceConfig> = [C, TTextPair];

type TAnyDeviceAccess = TDeviceAccess<TDeviceConfig>;

type TDeviceAccesses = Array<TAnyDeviceAccess>;

type TMaybeDeviceAccess = TAnyDeviceAccess | null;

type TMaybeDeviceAccesses = Array<TMaybeDeviceAccess>;

type TConnectAccessDevice = <C extends TDeviceConfig>(
    ...access: TDeviceAccess<C>
) => IAsyncPromise<TDeviceSession<C>>;

type TDownloadConnectedDeps<
    S extends TDeviceSession<TDeviceConfig>,
    D extends IDependencies,
> = [S, string, number, TProgressSinkWire<D>];

type TDownloadConnectedResult<
    S extends TDeviceSession<TDeviceConfig>,
    D extends IDependencies,
    R extends TTransferResult,
> = [R, TDownloadConnectedDeps<S, D>];

type TAnyDownloadConnectedResult<
    S extends TDeviceSession<TDeviceConfig>,
    D extends IDependencies,
> = TDownloadConnectedResult<S, D, TTransferResult>;

type TDownloadResultSelect = <R extends TTransferResult>(
    ...result: TCell<TDownloadConnectedResult<
        TDeviceSession<TDeviceConfig>,
        IDependencies,
        R
    >>
) => R;

type TDownloadFailure<
    S extends TDeviceSession<TDeviceConfig>,
    D extends IDependencies,
> = <R extends IReason>(
    ...reason: TCell<R>
) => TDownloadConnectedResult<S, D, TFailure<R["message"]>>;

type TDownloadFailureFor = <
    S extends TDeviceSession<TDeviceConfig>,
    D extends IDependencies,
>(...deps: TDownloadConnectedDeps<S, D>) => TDownloadFailure<S, D>;

type TDownloadSuccessDeps<
    S extends TDeviceSession<TDeviceConfig>,
    D extends IDependencies,
    P extends string,
> = [TDownloadConnectedDeps<S, D>, P];

type TDownloadSuccess<
    S extends TDeviceSession<TDeviceConfig>,
    D extends IDependencies,
    P extends string,
> = <R extends TConnectedRunResult<
    S[0],
    D,
    TAnyManifestPartsResult,
    number
>>(...completed: TCell<R>) => TDownloadConnectedResult<
    S,
    D,
    TSuccess<P, R[0]>
>;

type TDownloadSuccessFor = <
    S extends TDeviceSession<TDeviceConfig>,
    D extends IDependencies,
    P extends string,
>(...deps: TDownloadSuccessDeps<S, D, P>) => TDownloadSuccess<S, D, P>;

type TDownloadPreparedTransfer<P extends string> =
    | TSuccess<P, number>
    | TFailure<string>;

type TDownloadPreparedResult<
    S extends TDeviceSession<TDeviceConfig>,
    D extends IDependencies,
    P extends string,
> = TDownloadConnectedResult<S, D, TDownloadPreparedTransfer<P>>;

type TDownloadPrepared<
    S extends TDeviceSession<TDeviceConfig>,
    D extends IDependencies,
> = <P extends string>(...directory: TCell<P>) => IAsyncPromise<
    TDownloadPreparedResult<S, D, P>
>;

type TDownloadPreparedFor = <
    S extends TDeviceSession<TDeviceConfig>,
    D extends IDependencies,
>(...deps: TDownloadConnectedDeps<S, D>) => TDownloadPrepared<S, D>;

type TDownloadConnected = <
    S extends TDeviceSession<TDeviceConfig>,
    D extends IDependencies,
>(...deps: TDownloadConnectedDeps<S, D>) => IAsyncPromise<
    TAnyDownloadConnectedResult<S, D>
>;

export type {
    TAnyManifestPartsResult,
    TAnyDownloadConnectedResult,
    TAnyDeviceAccess,
    TConnectAccessDevice,
    TConnectedRun,
    TConnectedRunFor,
    TConnectedRunInput,
    TConnectedRunPromise,
    TConnectedRunResult,
    TConnectedResultDeps,
    TConnectedResultReply,
    TConnectedResultReplyFor,
    TConnectionHealth,
    TConnectionWatchDeps,
    TDeviceAccess,
    TDeviceAccesses,
    TDeviceCloseWire,
    TDeviceSession,
    TDownloadConnected,
    TDownloadConnectedDeps,
    TDownloadConnectedResult,
    TDownloadFailure,
    TDownloadFailureFor,
    TDownloadPrepared,
    TDownloadPreparedFor,
    TDownloadPreparedResult,
    TDownloadPreparedTransfer,
    TDownloadResultSelect,
    TDownloadSuccess,
    TDownloadSuccessDeps,
    TDownloadSuccessFor,
    TByteFold,
    TByteFoldStep,
    TDirectoryEntryReply,
    TDirectoryEntryReplyDeps,
    TDirectoryEntryReplyFor,
    TDirectoryFilesReply,
    TDirectoryFilesReplyFor,
    TDirectoryListReply,
    TDirectoryListReplyFor,
    TDirectoryManifest,
    TDirectoryManifestDeps,
    TDirectoryManifestResult,
    TDirectoryListGate,
    TDirectoryListPromises,
    TEntryManifest,
    TEntryBoundary,
    TEntryManifestFor,
    TEntryManifestPromiseFor,
    TEntryManifestResult,
    TEntryManifestAppendReply,
    TEntryManifestAppendReplyFor,
    TEntryManifestAppendResult,
    TEntryManifestAppendSelect,
    TEntryManifestFold,
    TEntryManifestFoldFor,
    TEntryManifestFoldState,
    TEntryManifestFoldStep,
    TEntryManifestNext,
    TEntryManifestNextDeps,
    TEntryManifestNextFor,
    TFileProgressDeps,
    TFtpEntryOf,
    TFtpEntryProbe,
    TFtpListing,
    TFtpListReply,
    TFtpListReplyFor,
    TFtpProgress,
    TFtpProgressFor,
    TFtpProgressStopDeps,
    TFtpSessionDeps,
    TFtpTransferDeps,
    TFtpTransferFor,
    TLiveDeviceSession,
    TManifest,
    TManifestFile,
    TManifestFiles,
    TManifestOf,
    TManifestParts,
    TManifestPartsDeps,
    TManifestPartsFor,
    TManifestPartsResult,
    TManifestSourceDeps,
    TManifestPrepared,
    TManifestPreparedDeps,
    TManifestPreparedFor,
    TMaybeDeviceAccess,
    TMaybeDeviceAccesses,
    TProgressDeps,
    TProgressInput,
    TProgressInterval,
    TProgressOf,
    TProgressOfDeps,
    TProgressOfResult,
    TProgressReporter,
    TProgressReporterFor,
    TProgressDue,
    TProgressDueDeps,
    TProgressMeasures,
    TProgressTiming,
    TProgressSink,
    TProgressSinkWire,
    TProgressState,
    TProtocolClient,
    TRemoteEntries,
    TRemoteEntry,
    TRemoteKind,
    TRemoteListing,
    TRemoteList,
    TRemoteListDeps,
    TRemoteListResult,
    TRemoteSize,
    TRemoteSizeBoundary,
    TRemoteSizeResult,
    TRunStem,
    TSelectSession,
    TSessionArm,
    TSessionArmFor,
    TSessionArmResult,
    TSessionDeps,
    TSourceDirectoryReply,
    TSourceDirectoryReplyFor,
    TSourceManifest,
    TSourceManifestDeps,
    TSourceManifestPromiseFor,
    TSourceManifestResult,
    TSourceManifestResults,
    TSourceManifestAppendReply,
    TSourceManifestAppendReplyFor,
    TSourceManifestAppendResult,
    TSourceManifestAppendSelect,
    TSourceManifestFold,
    TSourceManifestFoldFor,
    TSourceManifestFoldState,
    TSourceManifestFoldStep,
    TSourceManifestNext,
    TSourceManifestNextDeps,
    TSourceManifestNextFor,
    TSourceFiles,
    TSourceBoundary,
    TSourceSizeReply,
    TSourceSizeReplyFor,
    TSftpEntryOf,
    TSftpEntryProbe,
    TSftpListing,
    TSftpListReply,
    TSftpListReplyFor,
    TSftpSessionDeps,
    TSftpSizeReply,
    TSftpSizeReplyFor,
    TRemoteEntryOf,
    TFtpSizeReply,
    TFtpSizeReplyFor,
    TSftpStep,
    TSftpStepFor,
    TSftpStepInput,
    TSftpTransferDeps,
    TSftpTransferFor,
    TSftpTransferOptionsOf,
    TSftpTransferOptionsWire,
    TSpeedOf,
    TPrepareFile,
    TProtocolTransferResult,
    TGateTransfer,
    TGateTransferDeps,
    TTransfer,
    TAnyTransfer,
    TAnyTransferDeps,
    TTransferCompleteFor,
    TTransferComplete,
    TTransferCountResult,
    TTransferCountSelect,
    TTransferFold,
    TTransferFoldDeps,
    TTransferFoldFor,
    TTransferFoldState,
    TTransferFoldStep,
    TTransferGate,
    TTransferGatePromises,
    TTransferGateSelect,
    TTransferEffectPromise,
    TAsyncCount,
    TIncrement,
};
