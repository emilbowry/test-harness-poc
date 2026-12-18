import {
    AVAILABLE,
    CHECKING,
    UNAVAILABLE,
} from "../../shared/contracts/contracts.js";
import type {
    IAsyncPromise,
} from "../../shared/contracts/contracts.js";
import {
    connectAccessDevice,
} from "../download/download.js";
import type { TDeviceSession } from "../download/download.types.js";
import type {
    TConnectedDeviceArm,
    TConnectedDeviceArmFor,
    TConfigurationSummariesOf,
    TConfigurationSummaryOf,
    TDeviceAccessConnectionOf,
    TDeviceConnectionState,
    TDisconnectedDeviceArm,
    TDisconnectedDeviceArmFor,
    TSummaryOf,
} from "./availability.types.js";

const summaryOf: TSummaryOf = (...input) => [
    input[1],
    input[0].title,
    input[0].connection.protocol,
    input[2],
];

const connectedDeviceArmFor: TConnectedDeviceArmFor = (...input) =>
    (...session) => [
        summaryOf(input[0], input[1], AVAILABLE),
        session[0],
        null,
    ];

const disconnectedDeviceArmFor: TDisconnectedDeviceArmFor = (...input) =>
    (...reason) => [
        summaryOf(input[0], input[1], UNAVAILABLE),
        null,
        reason[0],
    ];

const deviceAccessConnectionOf: TDeviceAccessConnectionOf = (...deps) => [
    function () {
        const connected: IAsyncPromise<TDeviceSession<typeof deps[0][0]>> =
            connectAccessDevice(...deps[0]);
        const available: TConnectedDeviceArm<
            typeof deps[0][0],
            typeof deps[1]
        > = connectedDeviceArmFor(deps[0][0], deps[1]);
        const unavailable: TDisconnectedDeviceArm<
            typeof deps[0][0],
            typeof deps[1]
        > = disconnectedDeviceArmFor(deps[0][0], deps[1]);
        const state: IAsyncPromise<TDeviceConnectionState<
            typeof deps[0][0],
            typeof deps[1]
        >> = connected.then(available, unavailable);
        deps[2](state);
    },
    deps,
];

const configurationSummaryOf: TConfigurationSummaryOf = (...input) =>
    summaryOf(input[0], input[1], CHECKING);

const configurationSummariesOf: TConfigurationSummariesOf = (...devices) =>
    devices[0].map(configurationSummaryOf);

export {
    configurationSummariesOf,
    deviceAccessConnectionOf,
};
