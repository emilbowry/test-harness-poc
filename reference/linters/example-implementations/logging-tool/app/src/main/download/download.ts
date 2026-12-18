import {
    Client as BasicClient,
    FileType,
} from "basic-ftp";
import { mkdirSync } from "node:fs";
import { mkdtemp } from "node:fs/promises";
import path from "node:path";
import SftpClient from "ssh2-sftp-client";
import type {
    IAsyncPromise,
    IDependencies,
    IPathBoundary,
    TCell,
    TEffectWire,
    TEffectWireOf,
    TTransferProgress,
    TTruth,
} from "../../shared/contracts/contracts.js";
import {
    failureOf,
    FALSE,
    MILLISECONDS_PER_SECOND,
    successOf,
    TRUE,
    ZERO,
} from "../../shared/contracts/contracts.js";
import {
    COUNT_INCREMENT,
    PROGRESS_INTERVAL,
    RUN_STEM,
} from "./download.consts.js";
import type {
    IClock,
    IDirectoryOptions,
    IFtpClient,
    IFtpResponse,
    ISftpClient,
} from "./download.interfaces.js";
import type {
    TAnyManifestPartsResult,
    TAnyTransfer,
    TAsyncCount,
    TByteFold,
    TConnectAccessDevice,
    TConnectedResultReply,
    TConnectedResultReplyFor,
    TConnectedRun,
    TConnectedRunFor,
    TConnectedRunPromise,
    TConnectionHealth,
    TConnectionWatchDeps,
    TDeviceCloseWire,
    TDirectoryEntryReply,
    TDirectoryEntryReplyFor,
    TDirectoryFilesReply,
    TDirectoryFilesReplyFor,
    TDirectoryListGate,
    TDirectoryListPromises,
    TDirectoryListReply,
    TDirectoryListReplyFor,
    TDirectoryManifest,
    TDirectoryManifestDeps,
    TDirectoryManifestResult,
    TDownloadConnected,
    TDownloadFailure,
    TDownloadFailureFor,
    TDownloadPrepared,
    TDownloadPreparedFor,
    TDownloadPreparedResult,
    TDownloadResultSelect,
    TDownloadSuccess,
    TDownloadSuccessFor,
    TEntryBoundary,
    TEntryManifest,
    TEntryManifestAppendReply,
    TEntryManifestAppendReplyFor,
    TEntryManifestAppendResult,
    TEntryManifestAppendSelect,
    TEntryManifestFold,
    TEntryManifestFoldFor,
    TEntryManifestFoldState,
    TEntryManifestFor,
    TEntryManifestNext,
    TEntryManifestNextFor,
    TEntryManifestPromiseFor,
    TEntryManifestResult,
    TFtpEntryOf,
    TFtpListReply,
    TFtpListReplyFor,
    TFtpProgress,
    TFtpProgressFor,
    TFtpProgressStopDeps,
    TFtpSessionDeps,
    TFtpSizeReply,
    TFtpSizeReplyFor,
    TFtpTransferFor,
    TGateTransfer,
    TIncrement,
    TLiveDeviceSession,
    TManifest,
    TManifestFiles,
    TManifestOf,
    TManifestParts,
    TManifestPartsFor,
    TManifestPrepared,
    TManifestPreparedFor,
    TManifestSourceDeps,
    TPrepareFile,
    TProgressDue,
    TProgressDueDeps,
    TProgressMeasures,
    TProgressOf,
    TProgressOfDeps,
    TProgressOfResult,
    TProgressReporter,
    TProgressReporterFor,
    TProgressState,
    TProgressTiming,
    TProtocolTransferResult,
    TRemoteEntries,
    TRemoteList,
    TRemoteListDeps,
    TRemoteListing,
    TRemoteListResult,
    TRemoteSize,
    TRemoteSizeBoundary,
    TRemoteSizeResult,
    TSelectSession,
    TSessionArm,
    TSessionArmFor,
    TSftpEntryOf,
    TSftpListReply,
    TSftpListReplyFor,
    TSftpSessionDeps,
    TSftpSizeReply,
    TSftpSizeReplyFor,
    TSftpStep,
    TSftpStepFor,
    TSftpTransferFor,
    TSftpTransferOptionsOf,
    TSftpTransferOptionsWire,
    TSourceBoundary,
    TSourceDirectoryReply,
    TSourceDirectoryReplyFor,
    TSourceFiles,
    TSourceManifest,
    TSourceManifestAppendReply,
    TSourceManifestAppendReplyFor,
    TSourceManifestAppendResult,
    TSourceManifestAppendSelect,
    TSourceManifestFold,
    TSourceManifestFoldFor,
    TSourceManifestFoldState,
    TSourceManifestNext,
    TSourceManifestNextFor,
    TSourceManifestPromiseFor,
    TSourceManifestResult,
    TSourceManifestResults,
    TSourceSizeReply,
    TSourceSizeReplyFor,
    TSpeedOf,
    TTransferComplete,
    TTransferCompleteFor,
    TTransferCountSelect,
    TTransferEffectPromise,
    TTransferFold,
    TTransferFoldDeps,
    TTransferFoldFor,
    TTransferFoldState,
    TTransferGate,
    TTransferGatePromises,
    TTransferGateSelect,
} from "./download.types.js";

const DIRECTORY_OPTIONS: IDirectoryOptions = { recursive: true };

const sftpEntryOf: TSftpEntryOf = (...entry) => [
    entry[0].type === "d" ? "directory" : "file",
    entry[0].name,
    entry[0].size,
];

const ftpEntryOf: TFtpEntryOf = (...entry) => [
    entry[0].type === FileType.Directory ? "directory" : "file",
    entry[0].name,
    entry[0].size,
];

const sftpListReplyFor: TSftpListReplyFor = (...deps) => (...listed) => {
    const entries: TRemoteEntries = listed[0].map(sftpEntryOf);
    return [entries, deps, listed[0]];
};

const ftpListReplyFor: TFtpListReplyFor = (...deps) => (...listed) => {
    const entries: TRemoteEntries = listed[0].map(ftpEntryOf);
    return [entries, deps, listed[0]];
};

const remoteList: TRemoteList = (...deps) => {
    const sftpReply: TSftpListReply<typeof deps> =
        sftpListReplyFor(...deps);
    const ftpReply: TFtpListReply<typeof deps> =
        ftpListReplyFor(...deps);
    const listed: IAsyncPromise<TRemoteListResult<
        typeof deps,
        TRemoteListing
    >> = deps[0] instanceof SftpClient
        ? deps[0].list(deps[1]).then(sftpReply)
        : deps[0].list(deps[1]).then(ftpReply);
    return listed;
};

const sftpSizeReplyFor: TSftpSizeReplyFor = (...deps) => (...stats) => [
    stats[0].size,
    deps,
    stats[0],
];

const ftpSizeReplyFor: TFtpSizeReplyFor = (...deps) => (...size) => [
    size[0],
    deps,
    size[0],
];

const remoteSize: TRemoteSize = (...deps) => {
    const sftpReply: TSftpSizeReply<typeof deps> =
        sftpSizeReplyFor(...deps);
    const ftpReply: TFtpSizeReply<typeof deps> =
        ftpSizeReplyFor(...deps);
    const sized: IAsyncPromise<TRemoteSizeResult<
        typeof deps,
        TRemoteSizeBoundary
    >> = deps[0] instanceof SftpClient
        ? deps[0].stat(deps[1]).then(sftpReply)
        : deps[0].size(deps[1]).then(ftpReply);
    return sized;
};

const entryManifestAppendReplyFor: TEntryManifestAppendReplyFor = (
    ...deps
) => (...result) => [
    deps[2].concat(result[0][0]),
    deps[0],
    deps[1],
    deps[2],
    result[0][3],
];

const entryManifestNextFor: TEntryManifestNextFor = (...deps) =>
    (...files) => {
        const manifest: TEntryManifest<typeof deps[0]> =
            entryManifestFor(...deps[0]);
        const result: IAsyncPromise<TEntryManifestResult<
            typeof deps[0],
            typeof deps[1],
            TEntryBoundary
        >> = manifest(deps[1]);
        const append: TEntryManifestAppendReply<
            typeof deps[0],
            typeof deps[1],
            typeof files[0]
        > = entryManifestAppendReplyFor(deps[0], deps[1], files[0]);
        return result.then(append);
    };

const entryManifestAppendSelect: TEntryManifestAppendSelect = (...result) =>
    result[0][0];

const entryManifestFoldFor: TEntryManifestFoldFor = (...deps) =>
    (...step) => {
        const next: TEntryManifestNext<typeof deps, typeof step[1]> =
            entryManifestNextFor(deps, step[1]);
        const appended: IAsyncPromise<TEntryManifestAppendResult<
            typeof deps,
            typeof step[1],
            TManifestFiles,
            TEntryBoundary
        >> = step[0][0].then(next);
        const files: IAsyncPromise<TManifestFiles> =
            appended.then(entryManifestAppendSelect);
        return [files, deps];
    };

const directoryFilesReplyFor: TDirectoryFilesReplyFor = (...deps) =>
    (...files) => [files[0], deps];

const directoryListReplyFor: TDirectoryListReplyFor = (...deps) =>
    (...listed) => {
        const empty: TManifestFiles = [];
        const seeded: TEntryManifestFoldState<typeof deps> = [
            Promise.resolve(empty),
            deps,
        ];
        const fold: TEntryManifestFold<typeof deps> =
            entryManifestFoldFor(...deps);
        const folded: TEntryManifestFoldState<typeof deps> =
            listed[0][0][0].reduce(fold, seeded);
        const reply: TDirectoryFilesReply<typeof deps> =
            directoryFilesReplyFor(...deps);
        return folded[0].then(reply);
    };

const directoryManifest: TDirectoryManifest = (...deps) => {
    const remoteDeps: TRemoteListDeps = [
        deps[0],
        deps[1],
    ];
    const listed: IAsyncPromise<TRemoteListResult<
        TRemoteListDeps,
        TRemoteListing
    >> = remoteList(...remoteDeps);
    const retained: IAsyncPromise<typeof deps> = Promise.resolve(deps);
    const promises: TDirectoryListPromises<typeof deps> = [
        listed,
        retained,
    ];
    const gated: IAsyncPromise<TDirectoryListGate<typeof deps>> =
        Promise.all(promises);
    const reply: TDirectoryListReply<typeof deps> =
        directoryListReplyFor(...deps);
    return gated.then(reply);
};

const directoryEntryReplyFor: TDirectoryEntryReplyFor = (...deps) =>
    (...result) => [result[0][0], deps[0], deps[1], result[0]];

const directoryEntryManifestFor: TEntryManifestFor = (...deps) =>
    (...entry) => {
        const remote: ReturnType<IPathBoundary["join"]> = path.posix.join(
            deps[1],
            entry[0][1],
        );
        const destination: ReturnType<IPathBoundary["join"]> = path.join(
            deps[2],
            entry[0][1],
        );
        const nestedDeps: TDirectoryManifestDeps = [
            deps[0],
            remote,
            destination,
        ];
        const nested: IAsyncPromise<TDirectoryManifestResult<
            typeof nestedDeps,
            TManifestFiles
        >> = directoryManifest(...nestedDeps);
        const reply: TDirectoryEntryReply<typeof deps, typeof entry[0]> =
            directoryEntryReplyFor(deps, entry[0]);
        const directory: TEntryManifestPromiseFor<
            typeof deps,
            typeof entry[0],
            TDirectoryManifestResult<TDirectoryManifestDeps, TManifestFiles>
        > = nested.then(reply);
        return directory;
    };

const fileEntryManifestFor: TEntryManifestFor = (...deps) => (...entry) => {
    const remote: ReturnType<IPathBoundary["join"]> = path.posix.join(
        deps[1],
        entry[0][1],
    );
    const destination: ReturnType<IPathBoundary["join"]> = path.join(
        deps[2],
        entry[0][1],
    );
    const fileResult: TEntryManifestResult<
        typeof deps,
        typeof entry[0],
        null
    > = [[
        [remote, destination, entry[0][2]],
    ], deps, entry[0], null];
    const file: TEntryManifestPromiseFor<
        typeof deps,
        typeof entry[0],
        null
    > =
        Promise.resolve(fileResult);
    return file;
};

const entryManifestFor: TEntryManifestFor = (...deps) => (...entry) => {
    const manifest: TEntryManifest<typeof deps> =
        entry[0][0] === "directory"
            ? directoryEntryManifestFor(...deps)
            : fileEntryManifestFor(...deps);
    return manifest(entry[0]);
};

const sourceDirectoryReplyFor: TSourceDirectoryReplyFor = (...deps) =>
    (...result) => [result[0][0], deps, result[0]];

const sourceSizeReplyFor: TSourceSizeReplyFor = (...deps) =>
    (...result) => {
        const name: ReturnType<IPathBoundary["basename"]> =
            path.posix.basename(deps[1].path);
        const destination: ReturnType<IPathBoundary["join"]> = path.join(
            deps[2],
            name,
        );
        const files: TManifestFiles = [[
            deps[1].path,
            destination,
            result[0][0],
        ]];
        return [files, deps, result[0]];
    };

const directorySourceManifest: TSourceManifest = (...deps) => {
    const name: ReturnType<IPathBoundary["basename"]> =
        path.posix.basename(deps[1].path);
    const destination: ReturnType<IPathBoundary["join"]> = path.join(
        deps[2],
        name,
    );
    const directoryDeps: TDirectoryManifestDeps = [
        deps[0],
        deps[1].path,
        destination,
    ];
    const directoryResult: IAsyncPromise<TDirectoryManifestResult<
        typeof directoryDeps,
        TManifestFiles
    >> = directoryManifest(...directoryDeps);
    const directoryReply: TSourceDirectoryReply<typeof deps> =
        sourceDirectoryReplyFor(...deps);
    const directory: TSourceManifestPromiseFor<
        typeof deps,
        TDirectoryManifestResult<TDirectoryManifestDeps, TManifestFiles>
    > =
        directoryResult.then(directoryReply);
    return directory;
};

const fileSourceManifest: TSourceManifest = (...deps) => {
    const sizeDeps: TRemoteListDeps = [
        deps[0],
        deps[1].path,
    ];
    const sizeResult: IAsyncPromise<TRemoteSizeResult<
        typeof sizeDeps,
        TRemoteSizeBoundary
    >> = remoteSize(...sizeDeps);
    const sizeReply: TSourceSizeReply<typeof deps> =
        sourceSizeReplyFor(...deps);
    const file: TSourceManifestPromiseFor<
        typeof deps,
        TRemoteSizeResult<TRemoteListDeps, TRemoteSizeBoundary>
    > = sizeResult.then(sizeReply);
    return file;
};

const sourceManifest: TSourceManifest = (...deps) => {
    const manifest: TSourceManifest = deps[1].kind === "directory"
        ? directorySourceManifest
        : fileSourceManifest;
    return manifest(...deps);
};

const sourceManifestAppendReplyFor: TSourceManifestAppendReplyFor = (
    ...deps
) => (...result) => [
    deps[2].concat([result[0]]),
    deps[0],
    deps[1],
    deps[2],
    result[0][2],
];

const sourceManifestNextFor: TSourceManifestNextFor = (...deps) =>
    (...results) => {
        const result: IAsyncPromise<TSourceManifestResult<
            TManifestSourceDeps<typeof deps[0], typeof deps[1]>,
            TSourceBoundary
        >> = sourceManifest(deps[0][1], deps[1], deps[0][2]);
        const append: TSourceManifestAppendReply<
            typeof deps[0],
            typeof deps[1],
            typeof results[0]
        > = sourceManifestAppendReplyFor(deps[0], deps[1], results[0]);
        return result.then(append);
    };

const sourceManifestAppendSelect: TSourceManifestAppendSelect = (...result) =>
    result[0][0];

const sourceManifestFoldFor: TSourceManifestFoldFor = (...deps) =>
    (...step) => {
        const next: TSourceManifestNext<typeof deps, typeof step[1]> =
            sourceManifestNextFor(deps, step[1]);
        const appended: IAsyncPromise<TSourceManifestAppendResult<
            typeof deps,
            typeof step[1],
            TSourceManifestResults,
            TSourceBoundary
        >> = step[0][0].then(next);
        const results: IAsyncPromise<TSourceManifestResults> =
            appended.then(sourceManifestAppendSelect);
        return [results, deps];
    };

const sourceFiles: TSourceFiles = (...result) => result[0][0];

const byteFold: TByteFold = (...step) => step[0] + step[1][2];

const manifestPartsFor: TManifestPartsFor = (...deps) => (...parts) => {
    const files: TManifestFiles = parts[0].flatMap(sourceFiles);
    const manifest: TManifest = [files, ZERO];
    manifest[1] = files.reduce(byteFold, ZERO);
    return [manifest, deps, parts[0]];
};

const manifestOf: TManifestOf = (...deps) => {
    const empty: TSourceManifestResults = [];
    const seeded: TSourceManifestFoldState<typeof deps> = [
        Promise.resolve(empty),
        deps,
    ];
    const fold: TSourceManifestFold<typeof deps> =
        sourceManifestFoldFor(...deps);
    const folded: TSourceManifestFoldState<typeof deps> =
        deps[0].paths.reduce(fold, seeded);
    const join: TManifestParts<typeof deps> = manifestPartsFor(...deps);
    return folded[0].then(join);
};

const speedOf: TSpeedOf = (...deps) => {
    const measures: TProgressMeasures = [
        "speed",
        deps[0][3] + deps[1][2],
        deps[2] - deps[0][5],
        ZERO,
    ];
    if (measures[2] > ZERO) {
        measures[3] = measures[1];
        measures[3] *= MILLISECONDS_PER_SECOND;
        measures[3] /= measures[2];
    }
    return measures[3];
};

const progressOf: TProgressOf = (...deps) => {
    const progress: TProgressOfResult<typeof deps> = [
        deps[0][0],
        deps[1][0],
        deps[0][1],
        deps[0][2],
        deps[0][3] + deps[1][2],
        deps[0][4],
        deps[1][1],
        ZERO,
        null,
    ];
    progress[7] = speedOf(deps[0], deps[1], deps[2]);
    const eta: TProgressMeasures = [
        "speed",
        progress[5],
        progress[7],
        ZERO,
    ];
    eta[1] -= progress[4];
    eta[1] /= eta[2];
    if (progress[7] > ZERO) {
        progress[8] = eta[1];
    }
    return progress;
};

const progressDue: TProgressDue = (...deps) => {
    const timing: TProgressTiming = ["timing", deps[2], deps[1]];
    timing[1] -= timing[2];
    const due: TTruth = timing[1] >= PROGRESS_INTERVAL;
    return deps[0][3] ? TRUE : due;
};

const progressReporterFor: TProgressReporterFor = (...deps) =>
    (...input) => {
        const dueDeps: TProgressDueDeps = [
            input,
            deps[0][6],
            deps[2](),
        ];
        const due: TTruth = progressDue(...dueDeps);
        const progressDeps: TProgressOfDeps = [
            deps[0],
            input,
            dueDeps[2],
        ];
        const progress: TTransferProgress = progressOf(...progressDeps);
        if (due) {
            deps[0][6] = dueDeps[2];
            deps[1][0](deps[1][1], [progress]);
        }
        return [deps, input];
    };

const sftpStepFor: TSftpStepFor = (...deps) => (...input) => {
    deps[0]("transferring", deps[1][0], input[0], FALSE);
    return [deps, input];
};

const ftpProgressFor: TFtpProgressFor = (...deps) => (...input) => {
    deps[0]("transferring", deps[1][0], input[0].bytes, FALSE);
    return [deps, input];
};

const prepareFile: TPrepareFile = (...file) => {
    const directory: ReturnType<IPathBoundary["dirname"]> = path.dirname(
        file[0][1],
    );
    mkdirSync(directory, DIRECTORY_OPTIONS);
    return file[0];
};

const sftpTransferOptionsOf: TSftpTransferOptionsOf = (...step) => [
    { step: step[0] },
    step[0],
];

const transferGateSelect: TTransferGateSelect = (...gate) => gate[0][1];

const gateTransfer: TGateTransfer = (...deps) => {
    const retained: IAsyncPromise<typeof deps[1]> = Promise.resolve(
        deps[1],
    );
    const promises: TTransferGatePromises<typeof deps[1]> = [
        deps[0],
        retained,
    ];
    const gated: IAsyncPromise<TTransferGate<typeof deps[1]>> =
        Promise.all(promises);
    return gated.then(transferGateSelect);
};

const ftpProgressStopWireOf: TEffectWireOf<TFtpProgressStopDeps> = (
    ...client
) => [
    function () {
        client[0].trackProgress();
    },
    client,
];

const transferCompleteFor: TTransferCompleteFor = (...deps) =>
    (...count) => {
        deps[3][1] += 1;
        deps[3][3] += deps[1][2];
        deps[2]("transferring", null, ZERO, TRUE);
        return [deps, count];
    };

const sftpTransferFor: TSftpTransferFor = (...deps) => (...completed) => {
    deps[2]("transferring", deps[1][0], ZERO, TRUE);
    const step: TSftpStep<IDependencies> = sftpStepFor(
        deps[2],
        deps[1],
    );
    const options: TSftpTransferOptionsWire<typeof step> =
        sftpTransferOptionsOf(step);
    const transferred: IAsyncPromise<TProtocolTransferResult> =
        deps[0].fastGet(deps[1][0], deps[1][1], options[0]);
    const gated: IAsyncPromise<typeof completed[0]> = gateTransfer(
        transferred,
        completed[0],
    );
    const complete: TTransferComplete<typeof deps> =
        transferCompleteFor(...deps);
    return gated.then(complete);
};

const ftpTransferFor: TFtpTransferFor = (...deps) => (...completed) => {
    deps[2]("transferring", deps[1][0], ZERO, TRUE);
    const progress: TFtpProgress<IDependencies> = ftpProgressFor(
        deps[2],
        deps[1],
    );
    deps[0].trackProgress(progress);
    const stopped: TEffectWire<TFtpProgressStopDeps> =
        ftpProgressStopWireOf(deps[0]);
    const response: IAsyncPromise<IFtpResponse> = deps[0].downloadTo(
        deps[1][1],
        deps[1][0],
    );
    const transferred: IAsyncPromise<TProtocolTransferResult> =
        response.finally(stopped[0]);
    const gated: IAsyncPromise<typeof completed[0]> = gateTransfer(
        transferred,
        completed[0],
    );
    const complete: TTransferComplete<typeof deps> =
        transferCompleteFor(...deps);
    return gated.then(complete);
};

const transferCountSelect: TTransferCountSelect = (...result) =>
    result[0][1][0];

const increment: TIncrement = (...count) => count[0] + COUNT_INCREMENT;

const transferFoldFor: TTransferFoldFor = (...deps) => (...step) => {
    const transfer: TAnyTransfer = deps[0] instanceof SftpClient
        ? sftpTransferFor(deps[0], step[1], deps[1], deps[2])
        : ftpTransferFor(deps[0], step[1], deps[1], deps[2]);
    const transferred: TTransferEffectPromise<IDependencies> =
        step[0][0].then(transfer);
    const selected: TAsyncCount = transferred.then(transferCountSelect);
    const incremented: TAsyncCount = selected.then(increment);
    return [incremented, deps];
};

const connectedResultReplyFor: TConnectedResultReplyFor = (...deps) =>
    (...count) => {
        deps[2]("complete", null, ZERO, TRUE);
        return [count[0], deps[0], deps[1], deps[3]];
    };

const manifestPreparedFor: TManifestPreparedFor = (...deps) =>
    (...manifestWire) => {
        const manifest: TManifest = manifestWire[0][0];
        deps[3][2] = manifest[0].length;
        deps[3][4] = manifest[1];
        deps[3][5] = Date.now();
        deps[4]("transferring", null, ZERO, TRUE);
        const files: TManifestFiles = manifest[0].map(prepareFile);
        const foldDeps: TTransferFoldDeps<typeof deps[2][2][1]> = [
            deps[1],
            deps[4],
            deps[3],
        ];
        const seeded: TTransferFoldState<typeof deps[2][2][1]> = [
            Promise.resolve(ZERO),
            foldDeps,
        ];
        const fold: TTransferFold<typeof deps[2][2][1]> =
            transferFoldFor(...foldDeps);
        const transferred: TTransferFoldState<typeof deps[2][2][1]> =
            files.reduce(fold, seeded);
        const reply: TConnectedResultReply<
            typeof deps[0],
            typeof deps[2][2][1],
            typeof manifestWire[0]
        > = connectedResultReplyFor(
            deps[0],
            deps[2],
            deps[4],
            manifestWire[0],
        );
        return transferred[0].then(reply);
    };

const connectedRunFor: TConnectedRunFor = (...deps) =>
    (...run) => {
        const now: IClock = Date.now;
        const state: TProgressState = [
            run[1],
            ZERO,
            ZERO,
            ZERO,
            ZERO,
            now(),
            ZERO,
        ];
        const reporter: TProgressReporter<typeof run[2][1]> =
            progressReporterFor(state, run[2], now);
        reporter("scanning", null, ZERO, TRUE);
        const scanned: IAsyncPromise<TAnyManifestPartsResult> = manifestOf(
            deps[0],
            deps[1],
            run[0],
        );
        const prepared: TManifestPrepared<typeof deps[0], typeof run[2][1]> =
            manifestPreparedFor(deps[0], deps[1], run, state, reporter);
        return scanned.then(prepared);
    };

const sftpCloseWireOf: TEffectWireOf<TCell<ISftpClient>> = (...client) => [
    function () {
        return client[0].end();
    },
    client,
];

const ftpCloseWireOf: TEffectWireOf<TCell<IFtpClient>> = (...client) => [
    function () {
        client[0].close();
    },
    client,
];

const disconnectWireOf: TEffectWireOf<TConnectionHealth> = (...health) => [
    function () {
        health[0] = FALSE;
    },
    health,
];

const connectionWatchWireOf: TEffectWireOf<TConnectionWatchDeps> = (
    ...deps
) => [
    function () {
        if (deps[0] instanceof SftpClient) {
            deps[0].on("close", deps[1]);
            deps[0].on("end", deps[1]);
            deps[0].on("error", deps[1]);
        } else {
            deps[0].ftp.socket.once("close", deps[1]);
        }
    },
    deps,
];

const selectSession: TSelectSession = (...result) => result[0][0];

const sessionArmFor: TSessionArmFor = (...deps) => (...connected) => {
    const run: TConnectedRun<typeof deps[0]> = connectedRunFor(
        deps[0],
        deps[1],
    );
    const close: TDeviceCloseWire = deps[1] instanceof SftpClient
        ? sftpCloseWireOf(deps[1])
        : ftpCloseWireOf(deps[1]);
    const disconnect: TEffectWire<TConnectionHealth> = disconnectWireOf(
        TRUE,
    );
    const watch: TEffectWire<TConnectionWatchDeps> = connectionWatchWireOf(
        deps[1],
        disconnect[0],
    );
    watch[0]();
    const session: TLiveDeviceSession<typeof deps[0]> = [
        deps[0],
        run,
        close,
        disconnect[1],
    ];
    return [session, connected[0]];
};

const sftpConnectDevice: TConnectAccessDevice = (...access) => {
    const client: ISftpClient = new SftpClient();
    const deps: TSftpSessionDeps<typeof access[0]> = [access[0], client];
    const arm: TSessionArm<typeof deps> = sessionArmFor(...deps);
    const connected: IAsyncPromise<IDependencies[number]> = client.connect({
        host: access[0].connection.ip,
        port: access[0].connection.port,
        username: access[1][0],
        password: access[1][1],
    });
    return connected.then(arm).then(selectSession);
};

const ftpConnectDevice: TConnectAccessDevice = (...access) => {
    const client: IFtpClient = new BasicClient();
    const deps: TFtpSessionDeps<typeof access[0]> = [access[0], client];
    const arm: TSessionArm<typeof deps> = sessionArmFor(...deps);
    const connected: IAsyncPromise<IDependencies[number]> = client.access({
        host: access[0].connection.ip,
        port: access[0].connection.port,
        user: access[1][0],
        password: access[1][1],
        secure: access[0].connection.secure,
    });
    return connected.then(arm).then(selectSession);
};

const connectAccessDevice: TConnectAccessDevice = (...access) => {
    const arm: TConnectAccessDevice =
        access[0].connection.protocol === "sftp"
            ? sftpConnectDevice
            : ftpConnectDevice;
    return arm(...access);
};

const downloadFailureFor: TDownloadFailureFor = (...deps) => (...reason) => {
    const progress: TTransferProgress = [
        deps[2],
        "failed",
        ZERO,
        ZERO,
        ZERO,
        ZERO,
        null,
        ZERO,
        null,
    ];
    deps[3][0](deps[3][1], [progress]);
    return [failureOf(reason[0].message), deps];
};

const downloadSuccessFor: TDownloadSuccessFor = (...deps) =>
    (...completed) => [
        successOf(deps[1], completed[0][0]),
        deps[0],
    ];

const downloadPreparedFor: TDownloadPreparedFor = (...deps) =>
    (...directory) => {
        const run: TConnectedRunPromise<
            typeof deps[0][0],
            typeof deps[3][1]
        > =
            deps[0][1](directory[0], deps[2], deps[3]);
        const success: TDownloadSuccess<
            typeof deps[0],
            typeof deps[3][1],
            typeof directory[0]
        > = downloadSuccessFor(deps, directory[0]);
        const failure: TDownloadFailure<
            typeof deps[0],
            typeof deps[3][1]
        > = downloadFailureFor(...deps);
        const result: IAsyncPromise<TDownloadPreparedResult<
            typeof deps[0],
            typeof deps[3][1],
            typeof directory[0]
        >> = run.then(success, failure);
        return result;
    };

const downloadConnected: TDownloadConnected = (...deps) => {
    const runStem: ReturnType<IPathBoundary["resolve"]> = path.resolve(
        deps[1],
        RUN_STEM,
    );
    const prepared: IAsyncPromise<string> = mkdtemp(runStem);
    const start: TDownloadPrepared<typeof deps[0], typeof deps[3][1]> =
        downloadPreparedFor(...deps);
    const failure: TDownloadFailure<
        typeof deps[0],
        typeof deps[3][1]
    > = downloadFailureFor(...deps);
    return prepared.then(start, failure);
};

const downloadResultSelect: TDownloadResultSelect = (...result) =>
    result[0][0];

export { connectAccessDevice, downloadConnected, downloadResultSelect };
