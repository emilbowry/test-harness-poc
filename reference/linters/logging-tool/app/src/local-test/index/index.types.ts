import type {
    IAsyncPromise,
    TCell,
    TTextPair,
    TTransferProgresses,
} from "../../shared/contracts/contracts.js";
import type {
    TAnyDownloadConnectedResult,
    TDeviceSession,
} from "../../main/download/download.types.js";
import type {
    TDeviceConfig,
} from "../../main/settings/settings.types.js";
import type { IDirectoryEntry } from "./index.interfaces.js";

type TDeviceLogPair = [
    "source-one/device.log",
    "source-one/device.log",
];

type TVersionPair = [
    "source-one/version.txt",
    "source-one/version.txt",
];

type TCountersPair = [
    "source-two/archive/2026-08-26/counters.csv",
    "archive/2026-08-26/counters.csv",
];

type TEventsPair = [
    "source-two/archive/2026-08-26/events.log",
    "archive/2026-08-26/events.log",
];

type TExpectedFilePairs = [
    TDeviceLogPair,
    TVersionPair,
    TCountersPair,
    TEventsPair,
];

type TExpectedFilePair = TExpectedFilePairs[number];

type TInputRelative = "test-data/input";

type TFailureMessage = "Loopback transfer failed.";

type TCountMessage = "Downloaded file count differs from the fixture.";

type TContentMessage = "Downloaded bytes differ from the fixture.";

type TSuccessMessage = "Verified loopback transfer:";

type TProgressMessage = "Transfer progress did not complete.";

type TProgressCountMessage = "Transfer progress has the wrong file total.";

type TLocalDownloadResult = TAnyDownloadConnectedResult<
    TDeviceSession<TDeviceConfig>,
    TTransferProgresses
>;

type TLocalDownloadPromise = IAsyncPromise<TLocalDownloadResult>;

type TLocalDownloadPromises = [
    TLocalDownloadPromise,
    TLocalDownloadPromise,
];

type TLocalDownloadResults = [
    TLocalDownloadResult,
    TLocalDownloadResult,
];

type TLoginCredentials = ["operator", "operator-test-password"];

type TDeviceMessages = [
    "SFTP fixture device missing.",
    "FTP fixture device missing.",
];

type TAccessMessages = [
    "SFTP credential grant missing.",
    "FTP credential grant missing.",
];

type TEntryProbe = (...entry: TCell<IDirectoryEntry>) => boolean;

type TPairLabel<D extends TTextPair, P extends TExpectedFilePair> = `${
    D[0]
}:${D[1]}:${P[0]}:${P[1]}`;

type TFilePair<D extends TTextPair, P extends TExpectedFilePair> = [
    Buffer,
    Buffer,
    TPairLabel<D, P>,
];

type TPairReader<D extends TTextPair> = <P extends TExpectedFilePair>(
    ...file: TCell<P>
) => TFilePair<D, P>;

type TPairReaderFor = <D extends TTextPair>(...deps: D) => TPairReader<D>;

type TFilePairs = Array<TFilePair<TTextPair, TExpectedFilePair>>;

type TPairProbe = (
    ...pair: TCell<TFilePair<TTextPair, TExpectedFilePair>>
) => boolean;

export type {
    TAccessMessages,
    TContentMessage,
    TCountMessage,
    TDeviceMessages,
    TEntryProbe,
    TExpectedFilePair,
    TExpectedFilePairs,
    TFailureMessage,
    TFilePair,
    TFilePairs,
    TInputRelative,
    TLoginCredentials,
    TLocalDownloadPromise,
    TLocalDownloadPromises,
    TLocalDownloadResult,
    TLocalDownloadResults,
    TPairProbe,
    TPairLabel,
    TPairReader,
    TPairReaderFor,
    TSuccessMessage,
    TProgressMessage,
    TProgressCountMessage,
};
