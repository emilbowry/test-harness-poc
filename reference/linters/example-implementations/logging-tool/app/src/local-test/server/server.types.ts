import type {
    IAsyncPromise,
    IDependencies,
} from "../../shared/contracts/contracts.interfaces.js";
import type {
    TCell,
    TMaybeNumber,
    TEffectResult,
    TMillisecondsPerSecond,
    TOne,
    TTextPair,
    TTruth,
    TZero,
} from "../../shared/contracts/contracts.types.js";
import type {
    IAuthContext,
    IFileStats,
    ISessionAccept,
    ISftpAccept,
    ISftpWrapper,
    ISshAttributes,
    ISshClientInfo,
    ISshConnection,
    ISshFileEntry,
    ISshServer,
    ISshServerConfig,
} from "./server.interfaces.js";

type TNull = null;

type TTwo = 2;

type TThree = 3;

type TFour = 4;

type TTwoThousandFortyEight = 2_048;

type TRootPath = "/";

type TCurrentPath = ".";

type TParentPath = "..";

type TNul = "\0";

type TBackslash = "\\";

type TFileKind = "file";

type TDirectoryKind = "directory";

type TFileMarker = "-";

type TDirectoryMarker = "d";

type TEntryMarker = TFileMarker | TDirectoryMarker;

type TAuthenticationEvent = "authentication";

type TReadyEvent = "ready";

type TSessionEvent = "session";

type TSftpEvent = "sftp";

type TListeningEvent = "listening";

type TServerCloseEvent = "close";

type TStatEvent = "STAT";

type TLstatEvent = "LSTAT";

type TRealpathEvent = "REALPATH";

type TOpenEvent = "OPEN";

type TReadEvent = "READ";

type TOpenDirectoryEvent = "OPENDIR";

type TReadDirectoryEvent = "READDIR";

type TWriteEvent = "WRITE";

type TSetstatEvent = "SETSTAT";

type TFsetstatEvent = "FSETSTAT";

type TRemoveEvent = "REMOVE";

type TRenameEvent = "RENAME";

type TMkdirEvent = "MKDIR";

type TRmdirEvent = "RMDIR";

type TSymlinkEvent = "SYMLINK";

type TCloseEvent = "CLOSE";

type TServerOptions = [string, number, string, string, string];

type TFileHandle = [TFileKind, Buffer];

type TEntries = Array<ISshFileEntry<string, IFileStats>>;

type TTexts = Array<string>;

type TDirectoryHandle<E extends TTruth> = [TDirectoryKind, TEntries, E];

type THandle = TFileHandle | TDirectoryHandle<TTruth>;

type TMaybeHandle = THandle | TNull;

type THandles = Array<TMaybeHandle>;

type TMaybeConnection = ISshConnection | TNull;

type TConnections = Array<TMaybeConnection>;

type TServerCore = [ISshServer, TConnections];

type TServerState = [ISshServer, TConnections, IDependencies];

type TServerWire<O extends TServerOptions> = [
    IAsyncPromise<TServerState>,
    O,
];

type TStartServer = <O extends TServerOptions>(
    ...options: O
) => TServerWire<O>;

type TCloseWire<S extends TServerState> = [
    IAsyncPromise<IDependencies>,
    S,
];

type TCloseServer = <S extends TServerState>(
    ...state: S
) => TCloseWire<S>;

type TAttributes<S extends IFileStats> = ISshAttributes<S>;

type TAttributesOf = <S extends IFileStats>(
    ...stats: TCell<S>
) => TAttributes<S>;

type TSecondsInput = [number, TMillisecondsPerSecond];

type TSecondsOf = (...input: TSecondsInput) => number;

type TLongName<N extends string> = `${TEntryMarker}r--r--r-- 1 test test ${
    number
} Jan 1 00:00 ${N}`;

type TFileEntryInput<N extends string, S extends IFileStats> = [N, S];

type TFileEntry<N extends string, S extends IFileStats> = ISshFileEntry<
    N,
    S
>;

type TFileEntryOf = <N extends string, S extends IFileStats>(
    ...input: TFileEntryInput<N, S>
) => TFileEntry<N, S>;

type TLocalPath<R extends string, P extends string> = [
    TTruth,
    string,
    R,
    P,
];

type TLocalPathInput<R extends string, P extends string> = [R, P];

type TLocalPathOf = <R extends string, P extends string>(
    ...input: TLocalPathInput<R, P>
) => TLocalPath<R, P>;

type TRemotePath<P extends string> = TRootPath | P;

type TRemotePathOf = <P extends string>(
    ...remote: TCell<P>
) => TRemotePath<P>;

type TWithinRoot = (...paths: TTextPair) => boolean;

type TSftpDeps = TCell<string>;

type TTextProbe = (...text: TSftpDeps) => boolean;

type TCandidateInput = [string, TTruth];

type TCandidateProbe = (...candidate: TCandidateInput) => boolean;

type TMalformedInput = [string, TTexts];

type TMalformedPath = (...input: TMalformedInput) => boolean;

type TEligibilityInput = [TTruth, TTruth];

type TEligibleCandidate = (...input: TEligibilityInput) => boolean;

type TTextOrder = (...text: TTextPair) => number;

type TEntryFoldState = [TEntries, string, string];

type TEntryFoldInput<S extends TEntryFoldState, N extends string> = [S, N];

type TEntryFoldResult<S extends TEntryFoldState, N extends string> = [
    TEntries,
    S[1],
    N,
];

type TEntryFold = <S extends TEntryFoldState, N extends string>(
    ...input: TEntryFoldInput<S, N>
) => TEntryFoldResult<S, N>;

type TDirectoryEntriesWire<D extends string> = [TEntries, D];

type TDirectoryEntriesOf = <D extends string>(
    ...directory: TCell<D>
) => TDirectoryEntriesWire<D>;

type TCountCell = TCell<number>;

type TCountProbe = (...count: TCountCell) => boolean;

type TBufferProbe = (...buffer: TCell<Buffer>) => boolean;

type TKnownHandleInput = [TMaybeNumber, THandles];

type TKnownHandle = (...input: TKnownHandleInput) => boolean;

type THandleStateInput<H extends THandles> = [number, H];

type THandleState<H extends THandles> = H[number];

type THandleStateOf = <H extends THandles>(
    ...input: THandleStateInput<H>
) => THandleState<H>;

type THandleInput = [
    ISftpWrapper,
    THandles,
    TCountCell,
    THandle,
    number,
];

type TSendHandle = <D extends THandleInput>(...deps: D) => D;

type THandlerDeps = [ISftpWrapper, string];

type TPathEventInput = [number, string];

type TPathHandler<D extends THandlerDeps> = <I extends TPathEventInput>(
    ...input: I
) => TEffectResult<D, I>;

type TPathHandlerOf = <D extends THandlerDeps>(
    ...deps: D
) => TPathHandler<D>;

type TOpenDeps = [ISftpWrapper, string, THandles, TCountCell];

type TOpenInput = [number, string, number];

type TCountPair = [number, number];

type TCountFold = (...input: TCountPair) => number;

type TOpenHandler<D extends TOpenDeps> = <I extends TOpenInput>(
    ...input: I
) => TEffectResult<D, I>;

type TOpenHandlerOf = <D extends TOpenDeps>(...deps: D) => TOpenHandler<D>;

type TOpenExistingDeps = [ISftpWrapper, THandles, TCountCell, string];

type TReadDeps = [ISftpWrapper, THandles];

type TReadInput = [number, Buffer, number, number];

type TCountBufferPair = [number, Buffer];

type TReadEndOf = (...input: TCountBufferPair) => number;

type TReadHandler<D extends TReadDeps> = <I extends TReadInput>(
    ...input: I
) => TEffectResult<D, I>;

type TReadHandlerOf = <D extends TReadDeps>(...deps: D) => TReadHandler<D>;

type TReadContentsDeps = [ISftpWrapper, Buffer];

type THandleDeps = [ISftpWrapper, THandle];

type TOpenDirectoryHandler<D extends TOpenDeps> = <I extends TPathEventInput>(
    ...input: I
) => TEffectResult<D, I>;

type TOpenDirectoryHandlerOf = <D extends TOpenDeps>(
    ...deps: D
) => TOpenDirectoryHandler<D>;

type THandleEventHandler<D extends IDependencies> = <
    I extends TCountBufferPair,
>(...input: I) => TEffectResult<D, I>;

type THandleEventHandlerOf = <D extends TReadDeps>(
    ...deps: D
) => THandleEventHandler<D>;

type TReadDirectoryDeps = [ISftpWrapper, TDirectoryHandle<TTruth>];

type TDirectoryExhausted = (
    ...handle: TCell<TDirectoryHandle<TTruth>>
) => boolean;

type TDenyInput = [number, ...IDependencies];

type TDenyDeps = TCell<ISftpWrapper>;

type TDenyHandler<D extends TDenyDeps> = <I extends TDenyInput>(
    ...input: I
) => TEffectResult<D, I>;

type TDenyHandlerOf = <D extends TDenyDeps>(...deps: D) => TDenyHandler<D>;

type TInstallHandlers = <D extends THandlerDeps>(...deps: D) => D;

type TAuthDeps = TCell<TServerOptions>;

type TAuthHandler<D extends TAuthDeps> = <C extends IAuthContext>(
    ...context: TCell<C>
) => TEffectResult<D, TCell<C>>;

type TAuthHandlerOf = <D extends TAuthDeps>(...deps: D) => TAuthHandler<D>;

type TAuthProbeInput = [IAuthContext, TServerOptions];

type TAuthProbe = (...input: TAuthProbeInput) => boolean;

type TAuthContextProbe = (...context: TCell<IAuthContext>) => boolean;

type TSftpHandler<D extends TSftpDeps> = <A extends ISftpAccept>(
    ...accept: TCell<A>
) => TEffectResult<D, TCell<A>>;

type TSftpHandlerOf = <D extends TSftpDeps>(...deps: D) => TSftpHandler<D>;

type TSessionHandler<D extends TSftpDeps> = <A extends ISessionAccept>(
    ...accept: TCell<A>
) => TEffectResult<D, TCell<A>>;

type TSessionHandlerOf = <D extends TSftpDeps>(
    ...deps: D
) => TSessionHandler<D>;

type TReadyDeps = [ISshConnection, string];

type TReadyHandler<D extends TReadyDeps> = <
    U extends Array<IDependencies[number]>,
>(
    ...unit: U
) => TEffectResult<D, U>;

type TReadyHandlerOf = <D extends TReadyDeps>(
    ...deps: D
) => TReadyHandler<D>;

type TClientDeps = [TServerOptions, string, TConnections];

type TClientInput = [ISshConnection, ISshClientInfo];

type TClientHandler<D extends TClientDeps> = <I extends TClientInput>(
    ...client: I
) => TEffectResult<D, I>;

type TClientHandlerOf = <D extends TClientDeps>(
    ...deps: D
) => TClientHandler<D>;

type TClient = TClientHandler<TClientDeps>;

type TServerConfigOf = <K extends string>(
    ...privateKey: TCell<K>
) => ISshServerConfig<K>;

type TListenedState<
    C extends TServerCore,
    E extends Array<IDependencies[number]>,
> = [
    C[0],
    C[1],
    E,
];

type TListeningArm<C extends TServerCore> = <
    E extends Array<IDependencies[number]>,
>(
    ...events: E
) => TListenedState<C, E>;

type TListeningArmOf = <C extends TServerCore>(
    ...core: C
) => TListeningArm<C>;

type TEndConnection = <C extends TMaybeConnection>(
    ...connection: TCell<C>
) => C;

export type {
    TAttributesOf,
    TAuthenticationEvent,
    TAuthDeps,
    TAuthContextProbe,
    TAuthHandler,
    TAuthHandlerOf,
    TAuthProbe,
    TBackslash,
    TBufferProbe,
    TCandidateProbe,
    TClient,
    TClientHandler,
    TClientHandlerOf,
    TCloseEvent,
    TCloseWire,
    TCloseServer,
    TConnections,
    TCountCell,
    TCountProbe,
    TCurrentPath,
    TDirectoryEntriesOf,
    TDirectoryExhausted,
    TDirectoryHandle,
    TDirectoryKind,
    TDirectoryMarker,
    TDenyDeps,
    TDenyHandler,
    TDenyHandlerOf,
    TEligibleCandidate,
    TEndConnection,
    TEntries,
    TEntryFold,
    TEntryFoldState,
    TEntryMarker,
    TFsetstatEvent,
    TFileEntryOf,
    TFileHandle,
    TFileKind,
    TFileMarker,
    TFour,
    THandle,
    THandleDeps,
    THandleEventHandler,
    THandleEventHandlerOf,
    THandleStateOf,
    THandles,
    THandlerDeps,
    TInstallHandlers,
    TKnownHandle,
    TListeningArm,
    TListeningArmOf,
    TListeningEvent,
    TLstatEvent,
    TLocalPath,
    TLocalPathOf,
    TLongName,
    TMalformedPath,
    TCountBufferPair,
    TCountFold,
    TMaybeHandle,
    TMkdirEvent,
    TNul,
    TOne,
    TOpenDirectoryEvent,
    TOpenDirectoryHandler,
    TOpenDirectoryHandlerOf,
    TOpenDeps,
    TOpenEvent,
    TOpenExistingDeps,
    TOpenHandler,
    TOpenHandlerOf,
    TOpenInput,
    TParentPath,
    TPathHandler,
    TPathHandlerOf,
    TPathEventInput,
    TReadContentsDeps,
    TReadDeps,
    TReadDirectoryDeps,
    TReadDirectoryEvent,
    TReadEvent,
    TReadHandler,
    TReadHandlerOf,
    TReadInput,
    TReadEndOf,
    TReadyEvent,
    TReadyDeps,
    TReadyHandler,
    TReadyHandlerOf,
    TRealpathEvent,
    TRemoveEvent,
    TRenameEvent,
    TRmdirEvent,
    TRootPath,
    TRemotePath,
    TRemotePathOf,
    TSendHandle,
    TServerCloseEvent,
    TServerCore,
    TServerConfigOf,
    TServerOptions,
    TServerState,
    TServerWire,
    TSessionEvent,
    TSessionHandler,
    TSessionHandlerOf,
    TSetstatEvent,
    TSftpDeps,
    TSftpEvent,
    TSftpHandler,
    TSftpHandlerOf,
    TStartServer,
    TStatEvent,
    TSymlinkEvent,
    TTextOrder,
    TTextProbe,
    TTexts,
    TSecondsOf,
    TThree,
    TTwo,
    TTwoThousandFortyEight,
    TWithinRoot,
    TWriteEvent,
    TZero,
};
