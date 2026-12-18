import { once } from "node:events";
import {
    existsSync,
    lstatSync,
    readFileSync,
    readdirSync,
    realpathSync,
    statSync,
} from "node:fs";
import {
    createServer,
    Socket,
} from "node:net";
import path from "node:path";
import {
    ZERO,
} from "../../shared/contracts/contracts.js";
import type {
    IAsyncPromise,
    IDependencies,
    IPathBoundary,
    TCell,
    TEffectResult,
    TEffectSink,
    TEffectWire,
    TEffectWireOf,
    TTextPair,
    TTruth,
} from "../../shared/contracts/contracts.js";
import type { IDirectoryEntry } from "../index/index.interfaces.js";
import {
    BACKSLASH,
    CURRENT_PATH,
    DIRECTORY_MARKER,
    EMPTY_LENGTH,
    EVENT_LISTENING,
    EVENT_SERVER_CLOSE,
    FILE_MARKER,
    NUL,
    PARENT_PATH,
    PATH_SEPARATOR,
    ROOT_PATH,
} from "../server/server.consts.js";
import type {
    IFileStats,
    INodeBuffer,
    IRealpathSync,
} from "../server/server.interfaces.js";
import type {
    INetworkSocket,
} from "../../main/availability/availability.interfaces.js";
import type {
    INetworkServer,
} from "./ftp-server.interfaces.js";
import type {
    TCandidateProbe,
    TEligibleCandidate,
    TEntryMarker,
    TLocalPath,
    TLocalPathOf,
    TMalformedPath,
    TTextProbe,
    TTexts,
    TWithinRoot,
} from "../server/server.types.js";
import {
    FTP_COMMANDS,
    FTP_EVENTS,
    FTP_LISTING_PARTS,
    FTP_RESPONSES,
    FTP_SYNTAX,
} from "./ftp-server.consts.js";
import type {
    TCloseFtpServer,
    TCommandDeps,
    TCommandHandlerOf,
    TCommandInput,
    TCommandOf,
    TCommandSelection,
    TCommandTable,
    TCompleteLines,
    TConnectionDeps,
    TConnectionHandler,
    TConnectionHandlerFor,
    TDataDeps,
    TDataHandler,
    TDataHandlerFor,
    TDataSenderDeps,
    TDataSenderFor,
    TFtpAddressPort,
    TFtpAddressObjectOf,
    TFtpConnections,
    TFtpEntryFold,
    TFtpEntryFoldState,
    TFtpFileLine,
    TFtpListingLine,
    TFtpListeningArm,
    TFtpListeningArmOf,
    TFtpPortOf,
    TFtpServerCore,
    TFtpServerState,
    TFtpSession,
    TLastText,
    TLineSink,
    TLineSinkFor,
    TListPathOf,
    TListPathResult,
    TListingOf,
    TMaybeBuffer,
    TMaybeNetworkSocket,
    TMaybePassive,
    TParsedCommand,
    TPassiveArm,
    TPassiveArmOf,
    TPassiveAssign,
    TPassiveAssignFor,
    TPassiveCore,
    TPassiveDeps,
    TPassiveOf,
    TPassiveState,
    TPassiveTransferDeps,
    TPassiveWire,
    TPathBufferOf,
    TPathProbe,
    TRemotePathOf,
    TServerEnd,
    TSessionDeps,
    TSocketEnd,
    TSocketEvent,
    TSocketEventOf,
    TStartFtpServer,
    TTransferCompleteDeps,
    TTransferInput,
} from "./ftp-server.types.js";

const isNonEmpty: TTextProbe = (...text) =>
    text[0].length > EMPTY_LENGTH;

const isMalformedText: TTextProbe = (...text) =>
    text[0].includes(NUL) || text[0].includes(BACKSLASH);

const isParentRelative: TTextProbe = (...text) =>
    text[0] === PARENT_PATH
    || text[0].startsWith(`${PARENT_PATH}${path.sep}`);

const withinRoot: TWithinRoot = (...paths) => {
    const relative: ReturnType<IPathBoundary["relative"]> =
        path.relative(paths[0], paths[1]);
    const parent: TTruth = isParentRelative(relative);
    return !parent && !path.isAbsolute(relative);
};

const isReachablePath: TWithinRoot = (...paths) =>
    withinRoot(paths[0], paths[1]) && existsSync(paths[1]);

const isMalformedPath: TMalformedPath = (...input) =>
    isMalformedText(input[0]) || input[1].some(isMalformedText);

const isEligibleCandidate: TEligibleCandidate = (...input) =>
    !input[0] && input[1];

const canonicalMatches: TCandidateProbe = (...candidate) =>
    candidate[1] && realpathSync(candidate[0]) === candidate[0];

const localPathOf: TLocalPathOf = (...input) => {
    const segments: TTexts = input[1]
        .split(PATH_SEPARATOR)
        .filter(isNonEmpty);
    const candidate: ReturnType<IPathBoundary["resolve"]> =
        path.resolve(input[0], ...segments);
    const malformed: TTruth = isMalformedPath(input[1], segments);
    const reachable: TTruth = isReachablePath(input[0], candidate);
    const eligible: TTruth = isEligibleCandidate(malformed, reachable);
    const safe: TTruth = canonicalMatches(candidate, eligible);
    return [safe, candidate, input[0], input[1]];
};

const remotePathOf: TRemotePathOf = (...input) => [
    path.posix.resolve(input[0], input[1]),
    input,
];

const ftpFileLine: TFtpFileLine = (...input) => {
    const marker: TEntryMarker = input[0].isDirectory()
        ? DIRECTORY_MARKER
        : FILE_MARKER;
    const line: TFtpListingLine<typeof input> = `${
        marker
    }${FTP_LISTING_PARTS[0]} ${
        input[1].size
    } ${FTP_LISTING_PARTS[1]} ${input[0].name}${FTP_SYNTAX[0]}`;
    return [line, input];
};

const ftpEntryFold: TFtpEntryFold = (...input) => {
    const local: ReturnType<IPathBoundary["join"]> =
        path.join(input[0][1], input[1].name);
    const stats: IFileStats = lstatSync(local);
    const line: ReturnType<TFtpFileLine> = ftpFileLine(
        input[1],
        stats,
        local,
    );
    const lines: TTexts = stats.isSymbolicLink()
        ? input[0][0]
        : input[0][0].concat([line[0]]);
    return [lines, input[0][1], input[1].name];
};

const listingOf: TListingOf = (...directory) => {
    const entries: Array<IDirectoryEntry> = readdirSync(directory[0], {
        withFileTypes: true,
    });
    const seed: TFtpEntryFoldState = [
        [],
        directory[0],
        CURRENT_PATH,
    ];
    const folded: TFtpEntryFoldState = entries.reduce(
        ftpEntryFold,
        seed,
    );
    return [folded[0].join(FTP_SYNTAX[1]), directory[0]];
};

const isDirectoryPath: TPathProbe = (...local) =>
    local[0][0] && statSync(local[0][1]).isDirectory();

const isFilePath: TPathProbe = (...local) =>
    local[0][0] && statSync(local[0][1]).isFile();

const missingBufferOf: TPathBufferOf = (...local) => [null, local[0]];

const listingContentsOf: TPathBufferOf = (...local) => {
    const listing: ReturnType<TListingOf> = listingOf(local[0][1]);
    const contents: Buffer = Buffer.from(listing[0], FTP_SYNTAX[3]);
    return [contents, local[0]];
};

const fileContentsOf: TPathBufferOf = (...local) => {
    const contents: Buffer = readFileSync(local[0][1]);
    return [contents, local[0]];
};

const listingBufferOf: TPathBufferOf = (...local) => {
    const arm: TPathBufferOf = isDirectoryPath(local[0])
        ? listingContentsOf
        : missingBufferOf;
    return arm(...local);
};

const fileBufferOf: TPathBufferOf = (...local) => {
    const arm: TPathBufferOf = isFilePath(local[0])
        ? fileContentsOf
        : missingBufferOf;
    return arm(...local);
};

const lastText: TLastText = (...lines) => [
    lines[0].at(-1) ?? FTP_SYNTAX[1],
    lines[0],
];

const completeLines: TCompleteLines = (...lines) => [
    lines[0].slice(ZERO, -1),
    lines[0],
];

const commandOf: TCommandOf = (...line) => {
    const parts: TTexts = line[0].split(FTP_SYNTAX[2]);
    const tail: TTexts = parts.slice(1);
    const fields: TTextPair = [
        parts[0] ?? FTP_SYNTAX[1],
        tail.join(FTP_SYNTAX[2]),
    ];
    const normalized: TTextPair = [
        fields[0].toUpperCase(),
        fields[1],
    ];
    return [normalized[0], normalized[1], line[0]];
};

const listPathOf: TListPathOf = (...command) => [
    command[0][1]
        .replace(FTP_SYNTAX[4], FTP_SYNTAX[1])
        .trim(),
    command[0],
];

const passiveArmOf: TPassiveArmOf = (...core) => (...events) => [
    core[0],
    core[1],
    events[0],
];

const socketEventOf: TSocketEventOf = (...events) => [
    events[0][0] instanceof Socket ? events[0][0] : null,
    events[0],
];

const ftpAddressObjectOf: TFtpAddressObjectOf = (...address) => [
    typeof address[0] === "object" ? address[0] : null,
    address[0],
];

const ftpPortOf: TFtpPortOf = (...address) =>
    address[0] === null ? ZERO : address[0].port;

const ftpAddressPort: TFtpAddressPort = (...server) => {
    const address: ReturnType<INetworkServer["address"]> =
        server[0].address();
    const object: ReturnType<TFtpAddressObjectOf> =
        ftpAddressObjectOf(address);
    const port: ReturnType<TFtpPortOf> = ftpPortOf(object[0]);
    return [port, server[0]];
};

const passiveOf: TPassiveOf = (...deps) => {
    const server: INetworkServer = createServer();
    const connected: IAsyncPromise<IDependencies> = once(
        server,
        FTP_EVENTS[0],
    );
    const socket: IAsyncPromise<TSocketEvent<IDependencies>> =
        connected.then(socketEventOf);
    const core: TPassiveCore = [server, socket];
    const events: IAsyncPromise<IDependencies> = once(
        server,
        EVENT_LISTENING,
    );
    const arm: TPassiveArm<TPassiveCore> = passiveArmOf(...core);
    const started: IAsyncPromise<TPassiveState> = events.then(arm);
    server.listen(ZERO, deps[1]);
    return [started, deps];
};

const assignPassiveFor: TPassiveAssignFor = (...deps) => (...passive) => {
    const port: ReturnType<TFtpAddressPort> = ftpAddressPort(
        passive[0][0],
    );
    deps[0][3][0] = passive[0];
    deps[0][0].write(`${
        FTP_LISTING_PARTS[2]
    }${port[0]}${FTP_LISTING_PARTS[3]}`);
    return [deps, passive];
};

const transferCompleteWireOf: TEffectWireOf<
    TTransferCompleteDeps
> = (...deps) => [
    function () {
        deps[0].write(FTP_RESPONSES[9]);
        deps[1].close();
        deps[2][0] = null;
    },
    deps,
];

const sendDataSocket: TEffectSink<
    TDataSenderDeps,
    TCell<TSocketEvent<IDependencies>>
> = (...state) => {
    const socket: TMaybeNetworkSocket = state[1][0][0];
    const complete: TEffectWire<TTransferCompleteDeps> =
        transferCompleteWireOf(
            state[0][0][0],
            state[0][1][0],
            state[0][0][3],
        );
    if (socket === null) {
        state[0][0][0].write(FTP_RESPONSES[7]);
        state[0][1][0].close();
        state[0][0][3][0] = null;
    } else {
        socket.end(state[0][2], complete[0]);
    }
    return state;
};

const dataSenderFor: TDataSenderFor = (...deps) => (...event) => {
    const state: TEffectResult<
        typeof deps,
        TCell<typeof event[0]>
    > = [deps, [event[0]]];
    sendDataSocket(...state);
    return [deps, event[0]];
};

const sendContents: TEffectSink<
    TPassiveTransferDeps,
    TCell<TMaybeBuffer>
> = (...state) => {
    const contents: TMaybeBuffer = state[1][0];
    if (contents === null) {
        state[0][0][0].write(FTP_RESPONSES[7]);
    } else {
        const sender: ReturnType<TDataSenderFor> = dataSenderFor(
            state[0][0],
            state[0][1],
            contents,
        );
        state[0][0][0].write(FTP_RESPONSES[8]);
        state[0][1][1].then(sender);
    }
    return state;
};

const sendTransfer: TEffectSink<
    TSessionDeps,
    TTransferInput
> = (...state) => {
    const passive: TMaybePassive = state[1][0];
    const contents: TMaybeBuffer = state[1][1];
    if (passive === null) {
        state[0][0][0].write(FTP_RESPONSES[7]);
    } else {
        const deps: TPassiveTransferDeps = [state[0][0], passive];
        const transfer: TEffectResult<
            typeof deps,
            TCell<TMaybeBuffer>
        > = [deps, [contents]];
        sendContents(...transfer);
    }
    return state;
};

const unsupportedHandler: TEffectSink<
    TCommandDeps,
    TCommandInput
> = (...state) => {
    state[0][0][0].write(FTP_RESPONSES[11]);
    return state;
};

const userHandler: TEffectSink<TCommandDeps, TCommandInput> = (...state) => {
    if (state[1][0][1] === state[0][1][0]) {
        state[0][0][0].write(FTP_RESPONSES[1]);
    } else {
        state[0][0][0].write(FTP_RESPONSES[2]);
    }
    return state;
};

const passwordHandler: TEffectSink<
    TCommandDeps,
    TCommandInput
> = (...state) => {
    if (state[1][0][1] === state[0][1][1]) {
        state[0][0][0].write(FTP_RESPONSES[3]);
    } else {
        state[0][0][0].write(FTP_RESPONSES[2]);
    }
    return state;
};

const featureHandler: TEffectSink<
    TCommandDeps,
    TCommandInput
> = (...state) => {
    state[0][0][0].write(FTP_RESPONSES[4]);
    return state;
};

const okayHandler: TEffectSink<TCommandDeps, TCommandInput> = (...state) => {
    state[0][0][0].write(FTP_RESPONSES[5]);
    return state;
};

const systemHandler: TEffectSink<TCommandDeps, TCommandInput> = (...state) => {
    state[0][0][0].write(FTP_RESPONSES[6]);
    return state;
};

const printDirectoryHandler: TEffectSink<
    TCommandDeps,
    TCommandInput
> = (...state) => {
    state[0][0][0].write(
        `257 "${state[0][0][2][0]}"${FTP_SYNTAX[0]}`,
    );
    return state;
};

const changeDirectoryHandler: TEffectSink<
    TCommandDeps,
    TCommandInput
> = (...state) => {
    const remote: ReturnType<TRemotePathOf> = remotePathOf(
        state[0][0][2][0],
        state[1][0][1],
    );
    const local: TLocalPath<string, string> = localPathOf(
        state[0][0][1],
        remote[0],
    );
    if (isDirectoryPath(local)) {
        state[0][0][2][0] = remote[0];
        state[0][0][0].write(FTP_RESPONSES[5]);
    } else {
        state[0][0][0].write(FTP_RESPONSES[7]);
    }
    return state;
};

const parentDirectoryHandler: TEffectSink<
    TCommandDeps,
    TCommandInput
> = (...state) => {
    const command: TParsedCommand<string, string, string> = [
        FTP_COMMANDS[8],
        PARENT_PATH,
        state[1][0][2],
    ];
    const change: TEffectResult<
        typeof state[0],
        TCell<typeof command>
    > = [state[0], [command]];
    changeDirectoryHandler(...change);
    return state;
};

const passiveHandler: TEffectSink<
    TCommandDeps,
    TCommandInput
> = (...state) => {
    const deps: TPassiveDeps = [state[0][0][0], state[0][0][4]];
    const passive: TPassiveWire<typeof deps> = passiveOf(...deps);
    const session: TSessionDeps = [state[0][0]];
    const assign: TPassiveAssign<typeof session> =
        assignPassiveFor(...session);
    passive[0].then(assign);
    return state;
};

const listHandler: TEffectSink<TCommandDeps, TCommandInput> = (...state) => {
    const requested: TListPathResult<TCommandInput[0]> =
        listPathOf(state[1][0]);
    const remote: ReturnType<TRemotePathOf> = remotePathOf(
        state[0][0][2][0],
        requested[0],
    );
    const local: TLocalPath<string, string> = localPathOf(
        state[0][0][1],
        remote[0],
    );
    const contents: ReturnType<TPathBufferOf> = listingBufferOf(local);
    const transfer: TEffectResult<TSessionDeps, TTransferInput> = [
        [state[0][0]],
        [state[0][0][3][0], contents[0]],
    ];
    sendTransfer(...transfer);
    return state;
};

const retrieveHandler: TEffectSink<
    TCommandDeps,
    TCommandInput
> = (...state) => {
    const remote: ReturnType<TRemotePathOf> = remotePathOf(
        state[0][0][2][0],
        state[1][0][1],
    );
    const local: TLocalPath<string, string> = localPathOf(
        state[0][0][1],
        remote[0],
    );
    const contents: ReturnType<TPathBufferOf> = fileBufferOf(local);
    const transfer: TEffectResult<TSessionDeps, TTransferInput> = [
        [state[0][0]],
        [state[0][0][3][0], contents[0]],
    ];
    sendTransfer(...transfer);
    return state;
};

const sizeHandler: TEffectSink<TCommandDeps, TCommandInput> = (...state) => {
    const remote: ReturnType<TRemotePathOf> = remotePathOf(
        state[0][0][2][0],
        state[1][0][1],
    );
    const local: TLocalPath<string, string> = localPathOf(
        state[0][0][1],
        remote[0],
    );
    const contents: ReturnType<TPathBufferOf> = fileBufferOf(local);
    if (contents[0] === null) {
        state[0][0][0].write(FTP_RESPONSES[7]);
    } else {
        state[0][0][0].write(`213 ${
            contents[0].byteLength
        }${FTP_SYNTAX[0]}`);
    }
    return state;
};

const quitHandler: TEffectSink<TCommandDeps, TCommandInput> = (...state) => {
    state[0][0][0].write(FTP_RESPONSES[10]);
    state[0][0][0].end();
    return state;
};

const COMMAND_NAMES: TTexts = FTP_COMMANDS;

const COMMAND_HANDLERS: TCommandTable = [
    userHandler,
    passwordHandler,
    featureHandler,
    okayHandler,
    okayHandler,
    okayHandler,
    systemHandler,
    printDirectoryHandler,
    changeDirectoryHandler,
    parentDirectoryHandler,
    passiveHandler,
    listHandler,
    retrieveHandler,
    sizeHandler,
    quitHandler,
];

const commandHandlerOf: TCommandHandlerOf = (...command) => {
    const handler: TEffectSink<
        TCommandDeps,
        TCommandInput
    > = COMMAND_HANDLERS[COMMAND_NAMES.indexOf(command[0][0])]
        ?? unsupportedHandler;
    return [handler, command[0]];
};

const lineSinkFor: TLineSinkFor = (...deps) => (...line) => {
    const command: ReturnType<TCommandOf> = commandOf(line[0]);
    const selection: TCommandSelection<typeof command> =
        commandHandlerOf(command);
    const state: TEffectResult<
        typeof deps,
        TCell<typeof command>
    > = [deps, [command]];
    selection[0](...state);
    return [deps, line];
};

const dataHandlerFor: TDataHandlerFor = (...deps) => (...chunk) => {
    const retained: Buffer = Buffer.from(deps[2][0], FTP_SYNTAX[3]);
    const chunks: Array<Buffer> = [retained, chunk[0]];
    const combinedBuffer: Buffer = Buffer.concat(chunks);
    const combined: ReturnType<INodeBuffer["toString"]> =
        combinedBuffer.toString(FTP_SYNTAX[3]);
    const lines: TTexts = combined.split(FTP_SYNTAX[0]);
    const complete: ReturnType<TCompleteLines> = completeLines(lines);
    const last: ReturnType<TLastText> = lastText(lines);
    const commandDeps: TCommandDeps = [deps[0], deps[1]];
    const runLine: TLineSink<typeof commandDeps> =
        lineSinkFor(...commandDeps);
    deps[2][0] = last[0];
    complete[0].filter(isNonEmpty).forEach(runLine);
    return [deps, chunk];
};

const socketErrorWireOf: TEffectWireOf<TCell<INetworkSocket>> =
    (...socket) => [
        function () {
            socket[0].destroy();
        },
        socket,
    ];

const connectionHandlerFor: TConnectionHandlerFor = (...deps) =>
    (...socket) => {
        const session: TFtpSession = [
            socket[0],
            deps[2],
            [ROOT_PATH],
            [null],
            deps[0][0],
        ];
        const credentials: TTextPair = [deps[0][2], deps[0][3]];
        const buffer: TCell<string> = [FTP_SYNTAX[1]];
        const dataDeps: TDataDeps = [session, credentials, buffer];
        const data: TDataHandler<typeof dataDeps> =
            dataHandlerFor(...dataDeps);
        const socketError: TEffectWire<TCell<INetworkSocket>> =
            socketErrorWireOf(socket[0]);
        deps[1].push(socket[0]);
        socket[0].write(FTP_RESPONSES[0]);
        socket[0].on(FTP_EVENTS[1], data);
        socket[0].on(FTP_EVENTS[2], socketError[0]);
        return [deps, socket];
    };

const ftpListeningArmOf: TFtpListeningArmOf = (...core) => (...events) => [
    core[0],
    core[1],
    events[0],
];

const socketEnd: TSocketEnd = (...socket) => {
    socket[0].destroy();
    return socket[0];
};

const serverEnd: TServerEnd = (...server) => {
    server[0].close();
    return server[0];
};

const startReadOnlyFtpServer: TStartFtpServer = (...options) => {
    const configuredRoot: ReturnType<IPathBoundary["resolve"]> =
        path.resolve(options[4]);
    const root: ReturnType<IRealpathSync> = realpathSync(configuredRoot);
    const connections: TFtpConnections = [];
    const deps: TConnectionDeps = [options, connections, root];
    const connection: TConnectionHandler<typeof deps> =
        connectionHandlerFor(...deps);
    const server: INetworkServer = createServer(connection);
    const core: TFtpServerCore = [server, connections];
    const events: IAsyncPromise<IDependencies> = once(
        server,
        EVENT_LISTENING,
    );
    const arm: TFtpListeningArm<TFtpServerCore> =
        ftpListeningArmOf(...core);
    const started: IAsyncPromise<TFtpServerState> = events.then(arm);
    server.listen(options[1], options[0]);
    return [started, options];
};

const closeReadOnlyFtpServer: TCloseFtpServer = (...state) => {
    state[1].forEach(socketEnd);
    const closed: IAsyncPromise<IDependencies> = once(
        state[0],
        EVENT_SERVER_CLOSE,
    );
    serverEnd(state[0]);
    return [closed, state];
};

export { closeReadOnlyFtpServer, startReadOnlyFtpServer };
