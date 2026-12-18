import assert from "node:assert/strict";
import {
    readFileSync,
    readdirSync,
} from "node:fs";
import path from "node:path";
import type {
    IAsyncPromise,
    IDependencies,
    IPathBoundary,
    TCell,
    TDeviceIndex,
    TEffectSink,
    TMaybeTransferProgress,
    TTextPair,
    TTransferResult,
    TTransferProgress,
    TTransferProgresses,
    TTruth,
} from "../../shared/contracts/contracts.js";
import {
    TRUE,
    ZERO,
} from "../../shared/contracts/contracts.js";
import {
    accessesOf,
    authenticate,
    authSessionSelect,
} from "../../main/auth/auth.js";
import type {
    TAccessesResult,
    TAuthenticatedWire,
    TAuthSession,
    TCredentialGrants,
    TVaultAccount,
} from "../../main/auth/auth.types.js";
import {
    connectAccessDevice,
    downloadConnected,
    downloadResultSelect,
} from "../../main/download/download.js";
import type {
    TDeviceAccess,
    TDeviceSession,
    TMaybeDeviceAccess,
    TProgressSinkWire,
} from "../../main/download/download.types.js";
import { CONFIG } from "../../main/settings/settings.consts.js";
import type {
    TConfigJson,
    TDeviceConfig,
    TMaybeDevice,
} from "../../main/settings/settings.types.js";
import {
    FIXTURE_CREDENTIALS,
} from "../fixture/fixture.consts.js";
import {
    closeReadOnlyFtpServer,
    startReadOnlyFtpServer,
} from "../ftp-server/ftp-server.js";
import type {
    TFtpCloseWire,
    TFtpServerState,
    TFtpServerWire,
} from "../ftp-server/ftp-server.types.js";
import {
    closeReadOnlySftpServer,
    startReadOnlySftpServer,
} from "../server/server.js";
import type {
    TCloseWire,
    TServerOptions,
    TServerState,
    TServerWire,
} from "../server/server.types.js";
import {
    ACCESS_MESSAGES,
    CONTENT_MESSAGE,
    COUNT_MESSAGE,
    DEVICE_MESSAGES,
    EXPECTED_FILE_PAIRS,
    FAILURE_MESSAGE,
    INPUT_RELATIVE,
    LOGIN_CREDENTIALS,
    PROGRESS_COUNT_MESSAGE,
    PROGRESS_MESSAGE,
    SUCCESS_MESSAGE,
} from "./index.consts.js";
import type { IDirectoryEntry } from "./index.interfaces.js";
import type {
    TEntryProbe,
    TFilePairs,
    TPairProbe,
    TPairLabel,
    TPairReader,
    TPairReaderFor,
    TLocalDownloadPromise,
    TLocalDownloadPromises,
    TLocalDownloadResults,
} from "./index.types.js";

const isFile: TEntryProbe = (...entry) => entry[0].isFile();

const pairReaderFor: TPairReaderFor = (...deps) => (...file) => {
    const inputPath: ReturnType<IPathBoundary["join"]> = path.join(
        deps[0],
        file[0][0],
    );
    const outputPath: ReturnType<IPathBoundary["join"]> = path.join(
        deps[1],
        file[0][1],
    );
    const label: TPairLabel<typeof deps, typeof file[0]> = `${
        deps[0]
    }:${deps[1]}:${file[0][0]}:${file[0][1]}`;
    return [readFileSync(inputPath), readFileSync(outputPath), label];
};

const pairMatches: TPairProbe = (...pair) =>
    pair[0][2].length > 0 && pair[0][0].equals(pair[0][1]);

const verifyTransfer: TEffectSink<
    TTextPair,
    TCell<TTransferResult>
> = (...state) => {
    const result: TTransferResult = state[1][0];
    assert(result[0], FAILURE_MESSAGE);
    const outputEntries: Array<IDirectoryEntry> = readdirSync(result[1], {
        recursive: true,
        withFileTypes: true,
    });
    const outputFiles: Array<IDirectoryEntry> = outputEntries.filter(isFile);
    const countMatches: TTruth = outputFiles.length
        === EXPECTED_FILE_PAIRS.length;
    assert(countMatches, COUNT_MESSAGE);
    const readPair: TPairReader<TTextPair> = pairReaderFor(
        state[0][0],
        result[1],
    );
    const pairs: TFilePairs = EXPECTED_FILE_PAIRS.map(readPair);
    const matches: TTruth = pairs.every(pairMatches);
    assert(matches, CONTENT_MESSAGE);
    console.log(SUCCESS_MESSAGE, state[0][1], result[1]);
    return state;
};

const collectProgress: TEffectSink<
    TTransferProgresses,
    TCell<TTransferProgress>
> = (...state) => {
    state[0].push(state[1][0]);
    return state;
};

const verifyProgress: TEffectSink<
    TCell<string>,
    TCell<TTransferProgresses>
> = (...state) => {
    const last: TMaybeTransferProgress = state[1][0].at(-1) ?? null;
    assert(last, PROGRESS_MESSAGE);
    assert.equal(last[1], "complete", PROGRESS_MESSAGE);
    assert.equal(
        last[3],
        EXPECTED_FILE_PAIRS.length,
        PROGRESS_COUNT_MESSAGE,
    );
    return state;
};

const config: TConfigJson = CONFIG;

const inputRoot: ReturnType<IPathBoundary["resolve"]> = path.resolve(
    INPUT_RELATIVE,
);

const maybeSftp: TMaybeDevice = config.devices[0] ?? null;

const maybeFtp: TMaybeDevice = config.devices[1] ?? null;

assert(maybeSftp, DEVICE_MESSAGES[0]);

assert(maybeFtp, DEVICE_MESSAGES[1]);

const sftpDevice: TDeviceConfig = maybeSftp;

const ftpDevice: TDeviceConfig = maybeFtp;

const authenticated: TAuthenticatedWire<
    typeof LOGIN_CREDENTIALS,
    TVaultAccount
> = await authenticate(...LOGIN_CREDENTIALS);

const authSession: TAuthSession = authSessionSelect(authenticated);

const accesses: TAccessesResult<
    TConfigJson["devices"],
    TCredentialGrants
> = accessesOf(config.devices, authSession[1]);

const maybeSftpAccess: TMaybeDeviceAccess = accesses[0] ?? null;

const maybeFtpAccess: TMaybeDeviceAccess = accesses[1] ?? null;

assert(maybeSftpAccess, ACCESS_MESSAGES[0]);

assert(maybeFtpAccess, ACCESS_MESSAGES[1]);

const sftpAccess: TDeviceAccess<typeof sftpDevice> = maybeSftpAccess;

const ftpAccess: TDeviceAccess<typeof ftpDevice> = maybeFtpAccess;

const sftpOptions: TServerOptions = [
    sftpDevice.connection.ip,
    sftpDevice.connection.port,
    FIXTURE_CREDENTIALS[0],
    FIXTURE_CREDENTIALS[1],
    inputRoot,
];

const ftpOptions: TServerOptions = [
    ftpDevice.connection.ip,
    ftpDevice.connection.port,
    FIXTURE_CREDENTIALS[0],
    FIXTURE_CREDENTIALS[1],
    inputRoot,
];

const sftpStarted: TServerWire<TServerOptions> =
    startReadOnlySftpServer(...sftpOptions);

const ftpStarted: TFtpServerWire<TServerOptions> =
    startReadOnlyFtpServer(...ftpOptions);

const sftpServer: TServerState = await sftpStarted[0];

const ftpServer: TFtpServerState = await ftpStarted[0];

const sftpSession: TDeviceSession<typeof sftpDevice> =
    await connectAccessDevice(...sftpAccess);

const ftpSession: TDeviceSession<typeof ftpDevice> =
    await connectAccessDevice(...ftpAccess);

const sftpProgresses: TTransferProgresses = [];

const ftpProgresses: TTransferProgresses = [];

const sftpProgress: TProgressSinkWire<TTransferProgresses> = [
    collectProgress,
    sftpProgresses,
];

const ftpProgress: TProgressSinkWire<TTransferProgresses> = [
    collectProgress,
    ftpProgresses,
];

const sftpIndex: TDeviceIndex = ZERO;

const ftpIndex: TDeviceIndex = Number(TRUE);

const sftpDownload: TLocalDownloadPromise = downloadConnected(
    sftpSession,
    config.downloadLocation,
    sftpIndex,
    sftpProgress,
);

const ftpDownload: TLocalDownloadPromise = downloadConnected(
    ftpSession,
    config.downloadLocation,
    ftpIndex,
    ftpProgress,
);

const downloads: TLocalDownloadPromises = [
    sftpDownload,
    ftpDownload,
];

const downloaded: TLocalDownloadResults = await Promise.all(downloads);

const sftpResult: TTransferResult = downloadResultSelect(downloaded[0]);

const ftpResult: TTransferResult = downloadResultSelect(downloaded[1]);

sftpSession[2][0]();

ftpSession[2][0]();

const sftpClosed: TCloseWire<TServerState> =
    closeReadOnlySftpServer(...sftpServer);

const ftpClosed: TFtpCloseWire<TFtpServerState> =
    closeReadOnlyFtpServer(...ftpServer);

const closed: Array<IAsyncPromise<IDependencies>> = [
    sftpClosed[0],
    ftpClosed[0],
];

await Promise.all(closed);

const sftpVerification: TEffectSink<
    TTextPair,
    TCell<TTransferResult>
> = verifyTransfer;

const ftpVerification: TEffectSink<
    TTextPair,
    TCell<TTransferResult>
> = verifyTransfer;

sftpVerification([inputRoot, sftpDevice.title], [sftpResult]);

ftpVerification([inputRoot, ftpDevice.title], [ftpResult]);

verifyProgress([sftpDevice.title], [sftpProgresses]);

verifyProgress([ftpDevice.title], [ftpProgresses]);
