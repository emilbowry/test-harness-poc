import { generateKeyPairSync } from "node:crypto";
import { once } from "node:events";
import {
    existsSync,
    lstatSync,
    readFileSync,
    readdirSync,
    realpathSync,
    statSync,
} from "node:fs";
import path from "node:path";
import SSH from "ssh2";
import type {
    IAsyncPromise,
    IDependencies,
    IPathBoundary,
} from "../../shared/contracts/contracts.interfaces.js";
import type {
    TEffectSink,
    TFalse,
    TTruth,
} from "../../shared/contracts/contracts.types.js";
import {
    BACKSLASH,
    CURRENT_PATH,
    DIRECTORY_KIND,
    DIRECTORY_MARKER,
    EMPTY_LENGTH,
    EVENT_AUTHENTICATION,
    EVENT_FSETSTAT,
    EVENT_LISTENING,
    EVENT_LSTAT,
    EVENT_MKDIR,
    EVENT_OPEN,
    EVENT_OPENDIR,
    EVENT_READ,
    EVENT_READDIR,
    EVENT_READY,
    EVENT_REALPATH,
    EVENT_REMOVE,
    EVENT_RENAME,
    EVENT_RMDIR,
    EVENT_SERVER_CLOSE,
    EVENT_SESSION,
    EVENT_SETSTAT,
    EVENT_SFTP,
    EVENT_SFTP_CLOSE,
    EVENT_STAT,
    EVENT_SYMLINK,
    EVENT_WRITE,
    FILE_KIND,
    FILE_MARKER,
    HANDLE_LENGTH,
    HANDLE_OFFSET,
    INITIAL_HANDLE,
    MILLISECONDS_PER_SECOND,
    NUL,
    OPEN_READ,
    PARENT_PATH,
    PATH_SEPARATOR,
    ROOT_PATH,
    RSA_BITS,
    STATUS_EOF,
    STATUS_FAILURE,
    STATUS_NO_SUCH_FILE,
    STATUS_OK,
    STATUS_PERMISSION_DENIED,
} from "./server.consts.js";
import type {
    IFileStats,
    IKeyPair,
    INodeBuffer,
    IRealpathSync,
    IRsaOptions,
    ISftpWrapper,
    ISshAttributes,
    ISshFileEntry,
    ISshServer,
    ISshSession,
} from "./server.interfaces.js";
import type {
    TAttributesOf,
    TAuthContextProbe,
    TAuthDeps,
    TAuthHandler,
    TAuthHandlerOf,
    TAuthProbe,
    TBufferProbe,
    TCandidateProbe,
    TClient,
    TClientHandlerOf,
    TCloseServer,
    TConnections,
    TCountBufferPair,
    TCountCell,
    TCountFold,
    TCountProbe,
    TDirectoryEntriesOf,
    TDirectoryExhausted,
    TDirectoryHandle,
    TDenyDeps,
    TDenyHandler,
    TDenyHandlerOf,
    TEligibleCandidate,
    TEndConnection,
    TEntries,
    TEntryFold,
    TEntryFoldState,
    TEntryMarker,
    TFileEntryOf,
    TFileHandle,
    THandleDeps,
    THandleEventHandler,
    THandleEventHandlerOf,
    THandles,
    THandleStateOf,
    THandlerDeps,
    TInstallHandlers,
    TKnownHandle,
    TListeningArm,
    TListeningArmOf,
    TLocalPath,
    TLocalPathOf,
    TLongName,
    TMalformedPath,
    TMaybeHandle,
    TOpenDirectoryHandler,
    TOpenDirectoryHandlerOf,
    TOpenDeps,
    TOpenExistingDeps,
    TOpenHandler,
    TOpenHandlerOf,
    TOpenInput,
    TPathHandler,
    TPathHandlerOf,
    TPathEventInput,
    TReadContentsDeps,
    TReadDeps,
    TReadDirectoryDeps,
    TReadHandler,
    TReadHandlerOf,
    TReadInput,
    TReadEndOf,
    TReadyHandlerOf,
    TReadyHandler,
    TReadyDeps,
    TRemotePathOf,
    TSendHandle,
    TServerConfigOf,
    TServerCore,
    TServerState,
    TSecondsOf,
    TSessionHandler,
    TSessionHandlerOf,
    TSftpHandler,
    TSftpHandlerOf,
    TSftpDeps,
    TStartServer,
    TTextOrder,
    TTextProbe,
    TTexts,
    TWithinRoot,
} from "./server.types.js";

const KEY_OPTIONS: IRsaOptions = {
    modulusLength: RSA_BITS,
    privateKeyEncoding: {
        type: "pkcs1",
        format: "pem",
    },
    publicKeyEncoding: {
        type: "pkcs1",
        format: "pem",
    },
};

const secondsOf: TSecondsOf = (...input) => input[0] / input[1];

const attributesOf: TAttributesOf = (...stats) => {
    const atimeSeconds: ReturnType<TSecondsOf> = secondsOf(
        stats[0].atimeMs,
        MILLISECONDS_PER_SECOND,
    );
    const mtimeSeconds: ReturnType<TSecondsOf> = secondsOf(
        stats[0].mtimeMs,
        MILLISECONDS_PER_SECOND,
    );
    return {
        mode: stats[0].mode,
        uid: stats[0].uid,
        gid: stats[0].gid,
        size: stats[0].size,
        atime: Math.floor(atimeSeconds),
        mtime: Math.floor(mtimeSeconds),
    };
};

const fileEntryOf: TFileEntryOf = (...input) => {
    const marker: TEntryMarker = input[1].isDirectory()
        ? DIRECTORY_MARKER
        : FILE_MARKER;
    const longname: TLongName<typeof input[0]> = `${
        marker
    }r--r--r-- 1 test test ${
        input[1].size
    } Jan 1 00:00 ${input[0]}`;
    return {
        filename: input[0],
        longname,
        attrs: attributesOf(input[1]),
    };
};

const isNonEmpty: TTextProbe = (...text) =>
    text[0].length > EMPTY_LENGTH;

const isDotSegment: TTextProbe = (...text) =>
    text[0] === CURRENT_PATH || text[0] === PARENT_PATH;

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
    isMalformedText(input[0]) || input[1].some(isDotSegment);

const isEligibleCandidate: TEligibleCandidate = (...input) =>
    !input[0] && input[1];

const canonicalMatches: TCandidateProbe = (...candidate) => candidate[1]
    && realpathSync(candidate[0]) === candidate[0];

const remotePathOf: TRemotePathOf = (...remote) =>
    remote[0] === CURRENT_PATH ? ROOT_PATH : remote[0];

const localPathOf: TLocalPathOf = (...input) => {
    const remote: ReturnType<TRemotePathOf> = remotePathOf(input[1]);
    const segments: TTexts = remote
        .split(PATH_SEPARATOR)
        .filter(isNonEmpty);
    const candidate: ReturnType<IPathBoundary["resolve"]> =
        path.resolve(input[0], ...segments);
    const malformed: TTruth = isMalformedPath(remote, segments);
    const reachable: TTruth = isReachablePath(input[0], candidate);
    const eligible: TTruth = isEligibleCandidate(malformed, reachable);
    const safe: TTruth = canonicalMatches(candidate, eligible);
    return [safe, candidate, input[0], input[1]];
};

const textOrder: TTextOrder = (...text) =>
    text[0].localeCompare(text[1], "en");

const entryFold: TEntryFold = (...input) => {
    const local: ReturnType<IPathBoundary["join"]> =
        path.join(input[0][1], input[1]);
    const stats: IFileStats = lstatSync(local);
    const entry: ISshFileEntry<string, IFileStats> = fileEntryOf(
        input[1],
        stats,
    );
    const next: TEntries = stats.isSymbolicLink()
        ? input[0][0]
        : input[0][0].concat([entry]);
    return [next, input[0][1], input[1]];
};

const directoryEntriesOf: TDirectoryEntriesOf = (...directory) => {
    const names: TTexts = readdirSync(directory[0]).toSorted(textOrder);
    const seed: TEntryFoldState = [[], directory[0], CURRENT_PATH];
    const entries: TEntryFoldState = names.reduce(entryFold, seed);
    return [entries[0], directory[0]];
};

const isHandleBuffer: TBufferProbe = (...buffer) =>
    buffer[0].byteLength === HANDLE_LENGTH;

const isKnownHandle: TKnownHandle = (...input) => input[0] !== null
    && input[1][input[0]] !== undefined;

const handleStateOf: THandleStateOf = (...input) =>
    input[1][input[0]] ?? null;

const sendHandle: TSendHandle = (...deps) => {
    const handle: Buffer = Buffer.alloc(HANDLE_LENGTH);
    handle.writeUInt32BE(deps[2][0], HANDLE_OFFSET);
    deps[1][deps[2][0]] = deps[3];
    deps[2][0] += OPEN_READ;
    deps[0].handle(deps[4], handle);
    return deps;
};

const statHandlerOf: TPathHandlerOf = (...deps) => (...input) => {
    const local: TLocalPath<string, string> = localPathOf(
        deps[1],
        input[1],
    );
    if (!local[0]) {
        deps[0].status(input[0], STATUS_NO_SUCH_FILE);
    } else {
        const stats: IFileStats = statSync(local[1]);
        const attrs: ISshAttributes<IFileStats> = attributesOf(stats);
        deps[0].attrs(input[0], attrs);
    }
    return [deps, input];
};

const realpathHandlerOf: TPathHandlerOf = (...deps) => (...input) => {
    const divided: TTexts = input[1].split(PATH_SEPARATOR);
    const segments: TTexts = divided.filter(isNonEmpty);
    const normalized: ReturnType<IPathBoundary["posix"]["join"]> =
        path.posix.join(ROOT_PATH, ...segments);
    const local: TLocalPath<string, string> = localPathOf(
        deps[1],
        normalized,
    );
    if (!local[0]) {
        deps[0].status(input[0], STATUS_NO_SUCH_FILE);
    } else {
        const stats: IFileStats = statSync(local[1]);
        const entry: ISshFileEntry<string, IFileStats> = fileEntryOf(
            normalized,
            stats,
        );
        deps[0].name(input[0], [entry]);
    }
    return [deps, input];
};

const maskOf: TCountFold = (...input) => input[0] & input[1];

const isReadable: TCountProbe = (...count) => {
    const read: ReturnType<TCountFold> = maskOf(count[0], OPEN_READ);
    const residual: ReturnType<TCountFold> = maskOf(count[0], ~OPEN_READ);
    const readable: TTruth = read !== EMPTY_LENGTH;
    const exclusive: TTruth = residual === EMPTY_LENGTH;
    return readable && exclusive;
};

const openFileAt: TEffectSink<TOpenExistingDeps, TOpenInput> = (...state) => {
    const deps: TOpenExistingDeps = state[0];
    const input: TOpenInput = state[1];
    const stats: IFileStats = statSync(deps[3]);
    if (!stats.isFile()) {
        deps[0].status(input[0], STATUS_NO_SUCH_FILE);
    } else {
        const contents: Buffer = readFileSync(deps[3]);
        const handle: TFileHandle = [FILE_KIND, contents];
        sendHandle(deps[0], deps[1], deps[2], handle, input[0]);
    }
    return state;
};

const openPathHandlerOf: TOpenHandlerOf = (...deps) => (...input) => {
    const local: TLocalPath<string, string> = localPathOf(
        deps[1],
        input[1],
    );
    const openDeps: TOpenExistingDeps = [
        deps[0],
        deps[2],
        deps[3],
        local[1],
    ];
    if (!local[0]) {
        deps[0].status(input[0], STATUS_NO_SUCH_FILE);
    } else {
        openFileAt(openDeps, input);
    }
    return [deps, input];
};

const openHandlerOf: TOpenHandlerOf = (...deps) => {
    const openPath: TOpenHandler<TOpenDeps> = openPathHandlerOf(...deps);
    return (...input) => {
        if (!isReadable(input[2])) {
            deps[0].status(input[0], STATUS_PERMISSION_DENIED);
        } else {
            openPath(...input);
        }
        return [deps, input];
    };
};

const requestedEndOf: TCountFold = (...input) => input[0] + input[1];

const readEndOf: TReadEndOf = (...input) =>
    Math.min(input[0], input[1].byteLength);

const readContents: TEffectSink<TReadContentsDeps, TReadInput> = (...state) => {
    const deps: TReadContentsDeps = state[0];
    const input: TReadInput = state[1];
    if (input[2] >= deps[1].byteLength) {
        deps[0].status(input[0], STATUS_EOF);
    } else {
        const requestedEnd: ReturnType<TCountFold> =
            requestedEndOf(input[2], input[3]);
        const end: ReturnType<TReadEndOf> =
            readEndOf(requestedEnd, deps[1]);
        const data: Buffer = deps[1].subarray(input[2], end);
        deps[0].data(input[0], data);
    }
    return state;
};

const readPresent: TEffectSink<THandleDeps, TReadInput> = (...state) => {
    const deps: THandleDeps = state[0];
    const input: TReadInput = state[1];
    if (deps[1][0] !== FILE_KIND) {
        deps[0].status(input[0], STATUS_FAILURE);
    } else {
        const readDeps: TReadContentsDeps = [deps[0], deps[1][1]];
        readContents(readDeps, input);
    }
    return state;
};

const readKnown: TEffectSink<TReadDeps, TReadInput> = (...wire) => {
    const deps: TReadDeps = wire[0];
    const input: TReadInput = wire[1];
    const identifier: ReturnType<INodeBuffer["readUInt32BE"]> =
        input[1].readUInt32BE(HANDLE_OFFSET);
    const state: TMaybeHandle = handleStateOf(identifier, deps[1]);
    if (state === null) {
        deps[0].status(input[0], STATUS_FAILURE);
    } else {
        const present: THandleDeps = [deps[0], state];
        readPresent(present, input);
    }
    return wire;
};

const readHandlerOf: TReadHandlerOf = (...deps) => (...input) => {
    if (!isHandleBuffer(input[1])) {
        deps[0].status(input[0], STATUS_FAILURE);
    } else {
        readKnown(deps, input);
    }
    return [deps, input];
};

const openDirectoryAt: TEffectSink<
    TOpenExistingDeps,
    TPathEventInput
> = (...state) => {
    const deps: TOpenExistingDeps = state[0];
    const input: TPathEventInput = state[1];
    const stats: IFileStats = statSync(deps[3]);
    if (!stats.isDirectory()) {
        deps[0].status(input[0], STATUS_NO_SUCH_FILE);
    } else {
        const entries: TEntries = directoryEntriesOf(deps[3])[0];
        const state: TDirectoryHandle<TFalse> = [
            DIRECTORY_KIND,
            entries,
            false,
        ];
        sendHandle(deps[0], deps[1], deps[2], state, input[0]);
    }
    return state;
};

const openDirectoryHandlerOf: TOpenDirectoryHandlerOf = (...deps) =>
    (...input) => {
        const local: TLocalPath<string, string> = localPathOf(
            deps[1],
            input[1],
        );
        const openDeps: TOpenExistingDeps = [
            deps[0],
            deps[2],
            deps[3],
            local[1],
        ];
        if (!local[0]) {
            deps[0].status(input[0], STATUS_NO_SUCH_FILE);
        } else {
            openDirectoryAt(openDeps, input);
        }
        return [deps, input];
    };

const isDirectoryExhausted: TDirectoryExhausted = (...handle) =>
    handle[0][2] || handle[0][1].length === EMPTY_LENGTH;

const readDirectoryEntries: TEffectSink<
    TReadDirectoryDeps,
    TCountBufferPair
> = (...state) => {
    const deps: TReadDirectoryDeps = state[0];
    const input: TCountBufferPair = state[1];
    if (isDirectoryExhausted(deps[1])) {
        deps[0].status(input[0], STATUS_EOF);
    } else {
        deps[1][2] = true;
        deps[0].name(input[0], deps[1][1]);
    }
    return state;
};

const readPresentDirectory: TEffectSink<
    THandleDeps,
    TCountBufferPair
> = (...state) => {
    const deps: THandleDeps = state[0];
    const input: TCountBufferPair = state[1];
    if (deps[1][0] !== DIRECTORY_KIND) {
        deps[0].status(input[0], STATUS_FAILURE);
    } else {
        const readDeps: TReadDirectoryDeps = [deps[0], deps[1]];
        readDirectoryEntries(readDeps, input);
    }
    return state;
};

const readKnownDirectory: TEffectSink<
    TReadDeps,
    TCountBufferPair
> = (...wire) => {
    const deps: TReadDeps = wire[0];
    const input: TCountBufferPair = wire[1];
    const identifier: ReturnType<INodeBuffer["readUInt32BE"]> =
        input[1].readUInt32BE(HANDLE_OFFSET);
    const state: TMaybeHandle = handleStateOf(identifier, deps[1]);
    if (state === null) {
        deps[0].status(input[0], STATUS_FAILURE);
    } else {
        const present: THandleDeps = [deps[0], state];
        readPresentDirectory(present, input);
    }
    return wire;
};

const readDirectoryHandlerOf: THandleEventHandlerOf = (...deps) =>
    (...input) => {
        if (!isHandleBuffer(input[1])) {
            deps[0].status(input[0], STATUS_FAILURE);
        } else {
            readKnownDirectory(deps, input);
        }
        return [deps, input];
    };

const closeKnownHandle: TEffectSink<
    TReadDeps,
    TCountBufferPair
> = (...state) => {
    const deps: TReadDeps = state[0];
    const input: TCountBufferPair = state[1];
    const identifier: ReturnType<INodeBuffer["readUInt32BE"]> =
        input[1].readUInt32BE(HANDLE_OFFSET);
    if (!isKnownHandle(identifier, deps[1])) {
        deps[0].status(input[0], STATUS_FAILURE);
    } else {
        deps[1][identifier] = null;
        deps[0].status(input[0], STATUS_OK);
    }
    return state;
};

const closeHandleHandlerOf: THandleEventHandlerOf = (...deps) =>
    (...input) => {
        if (!isHandleBuffer(input[1])) {
            deps[0].status(input[0], STATUS_FAILURE);
        } else {
            closeKnownHandle(deps, input);
        }
        return [deps, input];
    };

const denyHandlerOf: TDenyHandlerOf = (...deps) => (...input) => {
    deps[0].status(input[0], STATUS_PERMISSION_DENIED);
    return [deps, input];
};

const installHandlers: TInstallHandlers = (...deps) => {
    const handles: THandles = [];
    const next: TCountCell = [INITIAL_HANDLE];
    const stat: TPathHandler<THandlerDeps> = statHandlerOf(
        deps[0],
        deps[1],
    );
    const realpath: TPathHandler<THandlerDeps> = realpathHandlerOf(
        deps[0],
        deps[1],
    );
    const open: TOpenHandler<TOpenDeps> = openHandlerOf(
        deps[0],
        deps[1],
        handles,
        next,
    );
    const read: TReadHandler<TReadDeps> = readHandlerOf(
        deps[0],
        handles,
    );
    const openDirectory: TOpenDirectoryHandler<TOpenDeps> =
        openDirectoryHandlerOf(
            deps[0],
            deps[1],
            handles,
            next,
        );
    const readDirectory: THandleEventHandler<TReadDeps> =
        readDirectoryHandlerOf(
            deps[0],
            handles,
        );
    const closeHandle: THandleEventHandler<TReadDeps> =
        closeHandleHandlerOf(
            deps[0],
            handles,
        );
    const deny: TDenyHandler<TDenyDeps> = denyHandlerOf(deps[0]);
    deps[0].on(EVENT_STAT, stat);
    deps[0].on(EVENT_LSTAT, stat);
    deps[0].on(EVENT_REALPATH, realpath);
    deps[0].on(EVENT_OPEN, open);
    deps[0].on(EVENT_READ, read);
    deps[0].on(EVENT_OPENDIR, openDirectory);
    deps[0].on(EVENT_READDIR, readDirectory);
    deps[0].on(EVENT_SFTP_CLOSE, closeHandle);
    deps[0].on(EVENT_WRITE, deny);
    deps[0].on(EVENT_SETSTAT, deny);
    deps[0].on(EVENT_FSETSTAT, deny);
    deps[0].on(EVENT_REMOVE, deny);
    deps[0].on(EVENT_RENAME, deny);
    deps[0].on(EVENT_MKDIR, deny);
    deps[0].on(EVENT_RMDIR, deny);
    deps[0].on(EVENT_SYMLINK, deny);
    return deps;
};

const isPasswordMethod: TAuthContextProbe = (...context) =>
    context[0].method === "password";

const userMatches: TAuthProbe = (...input) =>
    input[0].username === input[1][2];

const passwordMatches: TAuthProbe = (...input) =>
    "password" in input[0] && input[0].password === input[1][3];

const credentialsMatch: TAuthProbe = (...input) =>
    userMatches(...input) && passwordMatches(...input);

const authenticationMatches: TAuthProbe = (...input) =>
    isPasswordMethod(input[0]) && credentialsMatch(...input);

const authHandlerOf: TAuthHandlerOf = (...deps) => (...context) => {
    if (authenticationMatches(context[0], deps[0])) {
        context[0].accept();
    } else {
        context[0].reject();
    }
    return [deps, context];
};

const sftpHandlerOf: TSftpHandlerOf = (...deps) => (...accept) => {
    const sftp: ISftpWrapper = accept[0]();
    installHandlers(sftp, deps[0]);
    return [deps, accept];
};

const sessionHandlerOf: TSessionHandlerOf = (...deps) => (...accept) => {
    const session: ISshSession = accept[0]();
    const sftp: TSftpHandler<TSftpDeps> = sftpHandlerOf(deps[0]);
    session.on(EVENT_SFTP, sftp);
    return [deps, accept];
};

const readyHandlerOf: TReadyHandlerOf = (...deps) => (...unit) => {
    const session: TSessionHandler<TSftpDeps> = sessionHandlerOf(deps[1]);
    deps[0].on(EVENT_SESSION, session);
    return [deps, unit];
};

const clientHandlerOf: TClientHandlerOf = (...deps) => (...client) => {
    const auth: TAuthHandler<TAuthDeps> = authHandlerOf(deps[0]);
    const ready: TReadyHandler<TReadyDeps> = readyHandlerOf(
        client[0],
        deps[1],
    );
    deps[2].push(client[0]);
    client[0].on(EVENT_AUTHENTICATION, auth);
    client[0].on(EVENT_READY, ready);
    return [deps, client];
};

const serverConfigOf: TServerConfigOf = (...privateKey) => ({
    hostKeys: [privateKey[0]],
});

const listeningArmOf: TListeningArmOf = (...core) => (...events) => [
    core[0],
    core[1],
    events,
];

const endConnection: TEndConnection = (...connection) => {
    if (connection[0] !== null) {
        connection[0].end();
    }
    return connection[0];
};

const startReadOnlySftpServer: TStartServer = (...options) => {
    const configuredRoot: ReturnType<IPathBoundary["resolve"]> =
        path.resolve(options[4]);
    const root: ReturnType<IRealpathSync> = realpathSync(configuredRoot);
    const keyPair: IKeyPair = generateKeyPairSync("rsa", KEY_OPTIONS);
    const config: ReturnType<TServerConfigOf> =
        serverConfigOf(keyPair.privateKey);
    const connections: TConnections = [];
    const client: TClient = clientHandlerOf(options, root, connections);
    const server: ISshServer = new SSH.Server(config, client);
    const core: TServerCore = [server, connections];
    const events: IAsyncPromise<IDependencies> = once(
        server,
        EVENT_LISTENING,
    );
    const listening: TListeningArm<TServerCore> = listeningArmOf(...core);
    const started: IAsyncPromise<TServerState> = events.then(listening);
    server.listen(options[1], options[0]);
    return [started, options];
};

const closeReadOnlySftpServer: TCloseServer = (...state) => {
    state[1].forEach(endConnection);
    const closed: IAsyncPromise<IDependencies> = once(
        state[0],
        EVENT_SERVER_CLOSE,
    );
    state[0].close();
    return [closed, state];
};

export { closeReadOnlySftpServer, startReadOnlySftpServer };
