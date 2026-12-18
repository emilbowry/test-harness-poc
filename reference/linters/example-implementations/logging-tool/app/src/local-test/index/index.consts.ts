import type {
    TAccessMessages,
    TContentMessage,
    TCountMessage,
    TDeviceMessages,
    TExpectedFilePairs,
    TFailureMessage,
    TInputRelative,
    TLoginCredentials,
    TProgressCountMessage,
    TProgressMessage,
    TSuccessMessage,
} from "./index.types.js";

const EXPECTED_FILE_PAIRS: TExpectedFilePairs = [
    ["source-one/device.log", "source-one/device.log"],
    ["source-one/version.txt", "source-one/version.txt"],
    [
        "source-two/archive/2026-08-26/counters.csv",
        "archive/2026-08-26/counters.csv",
    ],
    [
        "source-two/archive/2026-08-26/events.log",
        "archive/2026-08-26/events.log",
    ],
];

const INPUT_RELATIVE: TInputRelative = "test-data/input";

const FAILURE_MESSAGE: TFailureMessage = "Loopback transfer failed.";

const COUNT_MESSAGE: TCountMessage =
    "Downloaded file count differs from the fixture.";

const CONTENT_MESSAGE: TContentMessage =
    "Downloaded bytes differ from the fixture.";

const SUCCESS_MESSAGE: TSuccessMessage = "Verified loopback transfer:";

const PROGRESS_MESSAGE: TProgressMessage =
    "Transfer progress did not complete.";

const PROGRESS_COUNT_MESSAGE: TProgressCountMessage =
    "Transfer progress has the wrong file total.";

const LOGIN_CREDENTIALS: TLoginCredentials = [
    "operator",
    "operator-test-password",
];

const DEVICE_MESSAGES: TDeviceMessages = [
    "SFTP fixture device missing.",
    "FTP fixture device missing.",
];

const ACCESS_MESSAGES: TAccessMessages = [
    "SFTP credential grant missing.",
    "FTP credential grant missing.",
];

export {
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
};
