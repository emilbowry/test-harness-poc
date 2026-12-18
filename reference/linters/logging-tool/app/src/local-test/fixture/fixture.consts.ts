import type {
    TFixtureCredentials,
    TFixtureModes,
    TFixtureSyntax,
    TListeningMessage,
} from "./fixture.types.js";

const FIXTURE_MODES: TFixtureModes = ["both", "sftp", "ftp"];

const FIXTURE_SYNTAX: TFixtureSyntax = [""];

const LISTENING_MESSAGE: TListeningMessage =
    "Loopback fixture listening:";

const FIXTURE_CREDENTIALS: TFixtureCredentials = [
    "collector",
    "loopback-test-password",
];

export {
    FIXTURE_CREDENTIALS,
    FIXTURE_MODES,
    FIXTURE_SYNTAX,
    LISTENING_MESSAGE,
};
