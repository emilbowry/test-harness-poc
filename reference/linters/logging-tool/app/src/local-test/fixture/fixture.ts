import path from "node:path";
import type {
    IPathBoundary,
    TCell,
    TEffectResult,
} from "../../shared/contracts/contracts.js";
import { CONFIG } from "../../main/settings/settings.consts.js";
import type {
    TConnectionConfig,
    TConfigJson,
    TDeviceConfig,
} from "../../main/settings/settings.types.js";
import { startReadOnlyFtpServer } from "../ftp-server/ftp-server.js";
import type {
    TFtpServerWire,
} from "../ftp-server/ftp-server.types.js";
import { INPUT_RELATIVE } from "../index/index.consts.js";
import { startReadOnlySftpServer } from "../server/server.js";
import type {
    TServerOptions,
    TServerWire,
} from "../server/server.types.js";
import {
    FIXTURE_CREDENTIALS,
    FIXTURE_MODES,
    FIXTURE_SYNTAX,
    LISTENING_MESSAGE,
} from "./fixture.consts.js";
import type {
    TDeviceModeProbe,
    TDeviceSink,
    TDeviceSinkFor,
    TFtpStarted,
    TFtpStartedFor,
    TFixtureAddress,
    TFixtureArgument,
    TFixtureDeps,
    TFixtureMode,
    TModeOf,
    TServerAddress,
    TStartConfiguredDevice,
    TStartedDeps,
    TSftpStarted,
    TSftpStartedFor,
} from "./fixture.types.js";

const ftpOrBothOf: TModeOf = (...argument) => [
    argument[0] === FIXTURE_MODES[2]
        ? FIXTURE_MODES[2]
        : FIXTURE_MODES[0],
    argument[0],
];

const modeOf: TModeOf = (...argument) => {
    const fallback: ReturnType<TModeOf> = ftpOrBothOf(argument[0]);
    const mode: TFixtureMode = argument[0] === FIXTURE_MODES[1]
        ? FIXTURE_MODES[1]
        : fallback[0];
    return [mode, argument[0]];
};

const shouldStart: TDeviceModeProbe = (...input) =>
    input[0] === FIXTURE_MODES[0]
    || input[0] === input[1].connection.protocol;

const sftpStartedFor: TSftpStartedFor = (...deps) => (...server) => {
    const connection: TConnectionConfig = deps[0].connection;
    const address: TFixtureAddress = `${connection.ip}:${connection.port}`;
    const serverAddress: TServerAddress = server[0][0].address();
    console.log(
        LISTENING_MESSAGE,
        deps[0].title,
        connection.protocol,
        address,
        deps[1],
        serverAddress,
    );
    return [deps, server];
};

const ftpStartedFor: TFtpStartedFor = (...deps) => (...server) => {
    const connection: TConnectionConfig = deps[0].connection;
    const address: TFixtureAddress = `${connection.ip}:${connection.port}`;
    const serverAddress: TServerAddress = server[0][0].address();
    console.log(
        LISTENING_MESSAGE,
        deps[0].title,
        connection.protocol,
        address,
        deps[1],
        serverAddress,
    );
    return [deps, server];
};

const startProtocol: TStartConfiguredDevice = (...state) => {
    const device: TDeviceConfig = state[1][0];
    const connection: TConnectionConfig = device.connection;
    const startedDeps: TStartedDeps = [device, state[0][1]];
    if (connection.protocol === FIXTURE_MODES[1]) {
        const started: TSftpStarted<typeof startedDeps> =
            sftpStartedFor(...startedDeps);
        const options: TServerOptions = [
            connection.ip,
            connection.port,
            FIXTURE_CREDENTIALS[0],
            FIXTURE_CREDENTIALS[1],
            state[0][1],
        ];
        const server: TServerWire<TServerOptions> =
            startReadOnlySftpServer(...options);
        server[0].then(started);
    } else {
        const started: TFtpStarted<typeof startedDeps> =
            ftpStartedFor(...startedDeps);
        const options: TServerOptions = [
            connection.ip,
            connection.port,
            FIXTURE_CREDENTIALS[0],
            FIXTURE_CREDENTIALS[1],
            state[0][1],
        ];
        const server: TFtpServerWire<TServerOptions> =
            startReadOnlyFtpServer(...options);
        server[0].then(started);
    }
    return state;
};

const startConfiguredDevice: TStartConfiguredDevice = (...state) => {
    if (shouldStart(state[0][0], state[1][0])) {
        startProtocol(...state);
    }
    return state;
};

const deviceSinkFor: TDeviceSinkFor = (...deps) => (...device) => {
    const state: TEffectResult<
        typeof deps,
        TCell<typeof device[0]>
    > = [deps, [device[0]]];
    startConfiguredDevice(...state);
    return [deps, device];
};

const config: TConfigJson = CONFIG;

const inputRoot: ReturnType<IPathBoundary["resolve"]> = path.resolve(
    INPUT_RELATIVE,
);

const argument: TFixtureArgument = process.argv[2] ?? FIXTURE_SYNTAX[0];

const mode: ReturnType<TModeOf> = modeOf(argument);

const deps: TFixtureDeps = [mode[0], inputRoot];

const start: TDeviceSink<typeof deps> = deviceSinkFor(...deps);

config.devices.forEach(start);
