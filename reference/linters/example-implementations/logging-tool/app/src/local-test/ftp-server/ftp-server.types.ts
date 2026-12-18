import type {
    IAsyncPromise,
    IDependencies,
    TCell,
    TEffectResult,
    TEffectSink,
    TTextPair,
    TTruth,
} from "../../shared/contracts/contracts.js";
import type {
    INetworkSocket,
} from "../../main/availability/availability.interfaces.js";
import type { IDirectoryEntry } from "../index/index.interfaces.js";
import type { TServerAddress } from "../fixture/fixture.types.js";
import type { IFileStats } from "../server/server.interfaces.js";
import type {
    TLocalPath,
    TEntryMarker,
    TServerOptions,
    TTexts,
} from "../server/server.types.js";
import type {
    IFtpAddress,
    INetworkServer,
} from "./ftp-server.interfaces.js";

type TFtpCommands = [
    "USER",
    "PASS",
    "FEAT",
    "TYPE",
    "STRU",
    "OPTS",
    "SYST",
    "PWD",
    "CWD",
    "CDUP",
    "EPSV",
    "LIST",
    "RETR",
    "SIZE",
    "QUIT",
];

type TFtpEvents = ["connection", "data", "error"];

type TFtpSyntax = ["\r\n", "", " ", "utf8", "-a"];

type TFtpResponses = [
    "220 Local test FTP ready\r\n",
    "331 Password required\r\n",
    "530 Invalid credentials\r\n",
    "230 Logged in\r\n",
    "211-Features\r\n EPSV\r\n SIZE\r\n UTF8\r\n211 End\r\n",
    "200 OK\r\n",
    "215 UNIX Type: L8\r\n",
    "550 Not available\r\n",
    "150 Opening data connection\r\n",
    "226 Transfer complete\r\n",
    "221 Goodbye\r\n",
    "502 Command not implemented\r\n",
];

type TFtpListingParts = [
    "r--r--r-- 1 test test",
    "Jan 1 00:00",
    "229 Entering Extended Passive Mode (|||",
    "|)\r\n",
];

type TFtpConnections = Array<INetworkSocket>;

type TFtpServerState = [INetworkServer, TFtpConnections, IDependencies];

type TFtpServerCore = [INetworkServer, TFtpConnections];

type TFtpListeningState<
    C extends TFtpServerCore,
    E extends IDependencies,
> = [C[0], C[1], E];

type TFtpListeningArm<C extends TFtpServerCore> = <
    E extends IDependencies,
>(...events: TCell<E>) => TFtpListeningState<C, E>;

type TFtpListeningArmOf = <C extends TFtpServerCore>(
    ...core: C
) => TFtpListeningArm<C>;

type TFtpServerWire<O extends TServerOptions> = [
    IAsyncPromise<TFtpServerState>,
    O,
];

type TStartFtpServer = <O extends TServerOptions>(
    ...options: O
) => TFtpServerWire<O>;

type TFtpCloseWire<S extends TFtpServerState> = [
    IAsyncPromise<IDependencies>,
    S,
];

type TCloseFtpServer = <S extends TFtpServerState>(
    ...state: S
) => TFtpCloseWire<S>;

type TMaybeNetworkSocket = INetworkSocket | null;

type TSocketEvent<E extends IDependencies> = [TMaybeNetworkSocket, E];

type TSocketEventOf = <E extends IDependencies>(
    ...events: TCell<E>
) => TSocketEvent<E>;

type TPassiveCore = [
    INetworkServer,
    IAsyncPromise<TSocketEvent<IDependencies>>,
];

type TPassiveStateOf<
    C extends TPassiveCore,
    E extends IDependencies,
> = [C[0], C[1], E];

type TPassiveState = TPassiveStateOf<TPassiveCore, IDependencies>;

type TMaybePassive = TPassiveState | null;

type TFtpSession = [
    INetworkSocket,
    string,
    TCell<string>,
    TCell<TMaybePassive>,
    string,
];

type TParsedCommand<
    C extends string,
    A extends string,
    L extends string,
> = [C, A, L];

type TCommandDeps = [TFtpSession, TTextPair];

type TCommandInput = TCell<
    TParsedCommand<string, string, string>
>;

type TCommandEntry = [
    string,
    TEffectSink<TCommandDeps, TCommandInput>,
];

type TCommandTable = Array<TCommandEntry[1]>;

type TCommandSelection<
    C extends TParsedCommand<string, string, string>,
> = [TCommandEntry[1], C];

type TCommandHandlerOf = <
    C extends TParsedCommand<string, string, string>,
>(...command: TCell<C>) => TCommandSelection<C>;

type TCommandOf = <L extends string>(
    ...line: TCell<L>
) => TParsedCommand<string, string, L>;

type TListPathResult<
    C extends TParsedCommand<string, string, string>,
> = [string, C];

type TListPathOf = <C extends TParsedCommand<string, string, string>>(
    ...command: TCell<C>
) => TListPathResult<C>;

type TLineSink<D extends TCommandDeps> = <I extends TCell<string>>(
    ...line: I
) => TEffectResult<D, I>;

type TLineSinkFor = <D extends TCommandDeps>(
    ...deps: D
) => TLineSink<D>;

type TDataDeps = [TFtpSession, TTextPair, TCell<string>];

type TDataHandler<D extends TDataDeps> = <I extends TCell<Buffer>>(
    ...chunk: I
) => TEffectResult<D, I>;

type TDataHandlerFor = <D extends TDataDeps>(
    ...deps: D
) => TDataHandler<D>;

type TConnectionDeps = [TServerOptions, TFtpConnections, string];

type TConnectionHandler<D extends TConnectionDeps> = <
    I extends TCell<INetworkSocket>,
>(...socket: I) => TEffectResult<D, I>;

type TConnectionHandlerFor = <D extends TConnectionDeps>(
    ...deps: D
) => TConnectionHandler<D>;

type TTextWire<V extends IDependencies[number]> = [string, V];

type TLastText = <L extends TTexts>(
    ...lines: TCell<L>
) => TTextWire<L>;

type TCompleteLinesWire<L extends TTexts> = [TTexts, L];

type TCompleteLines = <L extends TTexts>(
    ...lines: TCell<L>
) => TCompleteLinesWire<L>;

type TRemotePathOf = <I extends TTextPair>(
    ...input: I
) => TTextWire<I>;

type TFtpEntryFoldState = [TTexts, string, string];

type TFtpEntryFoldInput<
    S extends TFtpEntryFoldState,
    E extends IDirectoryEntry,
> = [S, E];

type TFtpEntryFoldResult<
    S extends TFtpEntryFoldState,
    E extends IDirectoryEntry,
> = [TTexts, S[1], E["name"]];

type TFtpEntryFold = <
    S extends TFtpEntryFoldState,
    E extends IDirectoryEntry,
>(...input: TFtpEntryFoldInput<S, E>) => TFtpEntryFoldResult<S, E>;

type TListingOf = <D extends string>(
    ...directory: TCell<D>
) => TTextWire<D>;

type TPassiveArm<C extends TPassiveCore> = <E extends IDependencies>(
    ...events: TCell<E>
) => TPassiveStateOf<C, E>;

type TPassiveArmOf = <C extends TPassiveCore>(
    ...core: C
) => TPassiveArm<C>;

type TPassiveDeps = [INetworkSocket, string];

type TPassiveWire<D extends TPassiveDeps> = [
    IAsyncPromise<TPassiveState>,
    D,
];

type TPassiveOf = <D extends TPassiveDeps>(
    ...deps: D
) => TPassiveWire<D>;

type TSessionDeps = [TFtpSession];

type TPassiveAssign<D extends TSessionDeps> = <P extends TPassiveState>(
    ...passive: TCell<P>
) => TEffectResult<D, TCell<P>>;

type TPassiveAssignFor = <D extends TSessionDeps>(
    ...deps: D
) => TPassiveAssign<D>;

type TMaybeBuffer = Buffer | null;

type TTransferInput = [TMaybePassive, TMaybeBuffer];

type TPassiveTransferDeps = [TFtpSession, TPassiveState];

type TPathBufferWire<
    R extends string,
    P extends string,
> = [TMaybeBuffer, TLocalPath<R, P>];

type TPathBufferOf = <R extends string, P extends string>(
    ...local: TCell<TLocalPath<R, P>>
) => TPathBufferWire<R, P>;

type TPathProbe = (
    ...local: TCell<TLocalPath<string, string>>
) => TTruth;

type TTransferCompleteDeps = [
    INetworkSocket,
    INetworkServer,
    TCell<TMaybePassive>,
];

type TDataSenderDeps = [TFtpSession, TPassiveState, Buffer];

type TDataSendResult<
    D extends TDataSenderDeps,
    E extends TSocketEvent<IDependencies>,
> = [D, E];

type TDataSenderFor = <D extends TDataSenderDeps>(
    ...deps: D
) => <E extends TSocketEvent<IDependencies>>(
    ...event: TCell<E>
) => TDataSendResult<D, E>;

type TSocketEnd = <S extends INetworkSocket>(...socket: TCell<S>) => S;

type TServerEnd = <S extends INetworkServer>(...server: TCell<S>) => S;

type TFtpFileInput = [IDirectoryEntry, IFileStats, string];

type TFtpListingLine<I extends TFtpFileInput> = `${TEntryMarker}${
    TFtpListingParts[0]
} ${I[1]["size"]} ${TFtpListingParts[1]} ${I[0]["name"]}${
    TFtpSyntax[0]
}`;

type TFtpFileWire<I extends TFtpFileInput> = [TFtpListingLine<I>, I];

type TFtpFileLine = <I extends TFtpFileInput>(
    ...input: I
) => TFtpFileWire<I>;

type TFtpAddressPortWire<S extends INetworkServer> = [number, S];

type TMaybeFtpAddress = IFtpAddress | null;

type TFtpPortOf = (
    ...address: TCell<TMaybeFtpAddress>
) => number;

type TFtpAddressObjectWire<A extends TServerAddress> = [
    TMaybeFtpAddress,
    A,
];

type TFtpAddressObjectOf = <A extends TServerAddress>(
    ...address: TCell<A>
) => TFtpAddressObjectWire<A>;

type TFtpAddressPort = <S extends INetworkServer>(
    ...server: TCell<S>
) => TFtpAddressPortWire<S>;

export type {
    TCloseFtpServer,
    TCommandDeps,
    TCommandEntry,
    TCommandHandlerOf,
    TCommandInput,
    TCommandOf,
    TCommandSelection,
    TCommandTable,
    TCompleteLines,
    TCompleteLinesWire,
    TConnectionDeps,
    TConnectionHandler,
    TConnectionHandlerFor,
    TDataDeps,
    TDataHandler,
    TDataHandlerFor,
    TDataSenderDeps,
    TDataSenderFor,
    TDataSendResult,
    TFtpCommands,
    TFtpEvents,
    TFtpListingParts,
    TFtpResponses,
    TFtpSyntax,
    TFtpAddressPort,
    TFtpAddressPortWire,
    TFtpAddressObjectOf,
    TFtpAddressObjectWire,
    TFtpCloseWire,
    TFtpConnections,
    TFtpEntryFold,
    TFtpEntryFoldInput,
    TFtpEntryFoldResult,
    TFtpEntryFoldState,
    TFtpFileInput,
    TFtpFileLine,
    TFtpFileWire,
    TFtpListingLine,
    TFtpListeningArm,
    TFtpListeningArmOf,
    TFtpListeningState,
    TFtpPortOf,
    TFtpServerCore,
    TFtpServerState,
    TFtpServerWire,
    TFtpSession,
    TLastText,
    TLineSink,
    TLineSinkFor,
    TListPathOf,
    TListPathResult,
    TListingOf,
    TMaybePassive,
    TMaybeBuffer,
    TMaybeFtpAddress,
    TMaybeNetworkSocket,
    TPathBufferOf,
    TPathBufferWire,
    TPathProbe,
    TParsedCommand,
    TPassiveAssign,
    TPassiveAssignFor,
    TPassiveArm,
    TPassiveArmOf,
    TPassiveCore,
    TPassiveDeps,
    TPassiveOf,
    TPassiveState,
    TPassiveStateOf,
    TPassiveTransferDeps,
    TPassiveWire,
    TRemotePathOf,
    TServerEnd,
    TSessionDeps,
    TSocketEnd,
    TSocketEvent,
    TSocketEventOf,
    TStartFtpServer,
    TTextWire,
    TTransferInput,
    TTransferCompleteDeps,
};
