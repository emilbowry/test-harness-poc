import {
    CHECKING,
    failureOf,
    FALSE,
    TRUE,
    UNAVAILABLE,
    ZERO,
} from "../../shared/contracts/contracts.js";
import type {
    IAsyncPromise,
    TCell,
    TDeviceSummaries,
    TDeviceIndex,
    TDeviceSummary,
    TEffectSink,
    TEffectWire,
    TEffectWireOf,
    TLoginResult,
    TTransferResult,
    TTransferProgress,
    TTruth,
} from "../../shared/contracts/contracts.js";
import type {
    TAvailabilityReplyArm,
    TAvailabilityReplyFor,
    TConfiguredReply,
    TLoginReply,
    TTransferReplyArm,
    TTransferReplyFor,
} from "../../shared/api/api.types.js";
import {
    configurationSummariesOf,
    deviceAccessConnectionOf,
} from "../availability/availability.js";
import type {
    TDeviceAccessConnectionDeps,
    TMaybeDeviceConnectionState,
    TMaybeDeviceSession,
} from "../availability/availability.types.js";
import {
    downloadConnected,
    downloadResultSelect,
} from "../download/download.js";
import {
    accessesOf,
    authenticate,
    authFailureOf,
    authSessionSelect,
    authSuccessOf,
} from "../auth/auth.js";
import type {
    TAuthenticatedWire,
    TAuthSession,
    TVaultAccount,
} from "../auth/auth.types.js";
import { CONFIG } from "../settings/settings.consts.js";
import type {
    TAvailabilitySummary,
    TAvailabilitySummaryDeps,
    TAvailabilitySummaryFor,
    TAvailabilityResponse,
    TAvailabilityResponseArm,
    TAvailabilityResponseArmDeps,
    TAvailabilityResponseArmFor,
    TAvailabilityResponseDeps,
    TAvailabilityResponseFor,
    TAvailabilityResponsePromise,
    TAvailabilityResponseSelect,
    TAccessReconnect,
    TAccessSelectionInput,
    TAccessStart,
    TAccessStartDeps,
    TAccessStartFor,
    TAccessSummaryStart,
    TAuthState,
    TAuthenticationPresent,
    TAuthenticatedUpdate,
    TAuthenticatedUpdateDeps,
    TAuthenticatedUpdateFor,
    TConnectionPendings,
    TConnectionPendingOf,
    TConnectionRefreshAttach,
    TConnectionRefreshAttachDeps,
    TConnectionRefreshAttachFor,
    TConnectionRefreshUpdate,
    TConnectionRefreshUpdateDeps,
    TConnectionRefreshUpdateFor,
    TConnectionRegistry,
    TConnectionRegistryEntry,
    TDeviceAccessState,
    TLoginFailureReplyFor,
    TLoginSuccessReplyFor,
    TMaybeAccessOf,
    TMaybeDeviceSummary,
    TMaybeSummaryOf,
    TMaybeDeviceOf,
    TMaybeRegistryEntry,
    TMaybeRegistryEntryOf,
    TMaybeSessionOf,
    TMaybeStateOf,
    TReconnect,
    TReconnectDeps,
    TReconnectFor,
    TRegistryEntryOf,
    TRegistrySummariesOf,
    TRegistrySummaryOf,
    TSessionAvailable,
    TTrustedSelection,
    TProgressSendWire,
    TTransferStart,
    TTransferStartDeps,
    TTransferStartFor,
    TTransferFailureMessageOf,
    TTransferPendingClearDeps,
    TUnavailableSummaryOf,
    TUpdatedAuthentication,
} from "./collector.types.js";
import type {
    TMaybeDeviceAccess,
    TMaybeDeviceAccesses,
} from "../download/download.types.js";
import type {
    TDeviceConfig,
    TMaybeDevice,
} from "../settings/settings.types.js";

import type { IProgressEventListener } from "../../shared/api/api.interfaces.js";
import type {
    TCreateCollector,
    TConfiguredHandlerFor,
    TAvailabilityHandlerFor,
    TStartHandlerFor,
    TLoginHandlerFor,
    TCollector,
    TCloseEntry,
} from "./collector.types.js";

const registryEntryOf: TRegistryEntryOf = (...summary) => [
    summary[0],
    null,
];

const registrySummaryOf: TRegistrySummaryOf = (...entry) => entry[0][0];

const registrySummariesOf: TRegistrySummariesOf = (...registry) => [
    registry[0].map(registrySummaryOf),
    registry[0],
];

const maybeRegistryEntryOf: TMaybeRegistryEntryOf = (...input) => [
    input[0][input[1]] ?? null,
    input[0],
    input[1],
];

const maybeDeviceOf: TMaybeDeviceOf = (...input) => [
    input[0][input[1]] ?? null,
    input[0],
    input[1],
];

const maybeAccessOf: TMaybeAccessOf = (...input) => [
    input[0][0][input[1]] ?? null,
    input[0],
    input[1],
];

const maybeSummaryOf: TMaybeSummaryOf = (...input) => [
    input[0][input[1]] ?? null,
    input,
];

const maybeStateOf: TMaybeStateOf = (...input) => {
    const entry: TMaybeRegistryEntry = maybeRegistryEntryOf(...input)[0];
    const state: TMaybeDeviceConnectionState = entry === null
        ? null
        : entry[1];
    return [state, input[0], input[1]];
};

const maybeSessionOf: TMaybeSessionOf = (...input) => {
    const selected: TMaybeDeviceConnectionState = maybeStateOf(
        ...input,
    )[0];
    const session: TMaybeDeviceSession = selected === null
        ? null
        : selected[1];
    return [session, input[0], input[1]];
};

const connectionRefreshUpdateFor: TConnectionRefreshUpdateFor = (...deps) =>
    (...state) => {
        const index: TDeviceIndex = state[0][0][0];
        deps[0][index] = [state[0][0], state[0]];
        deps[1][index] = FALSE;
        return [deps, state];
    };

const connectionRefreshAttachFor: TConnectionRefreshAttachFor = (...deps) =>
    (...promise) => {
        promise[0].then(deps[0]);
        return [deps, promise];
    };

const connectionPendingOf: TConnectionPendingOf = (...summary) =>
    summary[0][3] === CHECKING;

const sessionAvailable: TSessionAvailable = (...session) =>
    session[0] === null
        ? FALSE
        : session[0][3][0];

const unavailableSummaryOf: TUnavailableSummaryOf = (...summary) => [
    [summary[0][0], summary[0][1], summary[0][2], UNAVAILABLE],
    summary[0],
];

const maybeSessionCloseWireOf: TEffectWireOf<
    TCell<TMaybeDeviceSession>
> = (...session) => [
    function () {
        if (session[0] !== null) {
            session[0][2][0]();
        }
    },
    session,
];

const accessSummaryStart: TAccessSummaryStart<TAccessStartDeps> = (
    ...state
) => {
    state[0][0][state[1][1]] = [state[1][2], null];
    if (state[1][0] === null) {
        state[0][0][state[1][1]] = [
            unavailableSummaryOf(state[1][2])[0],
            null,
        ];
        state[0][1][state[1][1]] = FALSE;
    } else {
        const connection: TEffectWire<TDeviceAccessConnectionDeps<
            TDeviceConfig,
            number,
            TConnectionRefreshAttachDeps
        >> = deviceAccessConnectionOf(
            state[1][0],
            state[1][1],
            state[0][2],
        );
        connection[0]();
    }
    return state;
};

const accessStartFor: TAccessStartFor = (...deps) => (...input) => {
    const index: TDeviceIndex = input[1];
    const previous: TMaybeDeviceSession = maybeSessionOf(
        deps[0],
        index,
    )[0];
    const close: TEffectWire<TCell<TMaybeDeviceSession>> =
        maybeSessionCloseWireOf(previous);
    const summary: TMaybeDeviceSummary = maybeSummaryOf(
        deps[3],
        index,
    )[0];
    close[0]();
    deps[1][index] = TRUE;
    if (summary === null) {
        deps[1][index] = FALSE;
    } else {
        accessSummaryStart(deps, [input[0], index, summary]);
    }
    return [deps, input];
};

const authenticatedUpdateFor: TAuthenticatedUpdateFor = (...deps) =>
    (...authenticated) => {
        const session: TAuthSession = authSessionSelect(
            authenticated[0],
        );
        const accesses: TMaybeDeviceAccesses = accessesOf(
            deps[2],
            session[1],
        );
        deps[0][0] = session;
        deps[1][0] = accesses;
        accesses.forEach(deps[3]);
        return [deps, authenticated];
    };

const accessReconnect: TAccessReconnect = (...state) => {
    if (!state[0][0][state[1][1]]) {
        state[0][0][state[1][1]] = TRUE;
        const connection: TEffectWire<TDeviceAccessConnectionDeps<
            TDeviceConfig,
            number,
            TConnectionRefreshAttachDeps
        >> = deviceAccessConnectionOf(
            state[1][0],
            state[1][1],
            state[0][1],
        );
        connection[0]();
    }
    return state;
};

const reconnectFor: TReconnectFor = (...deps) => (...index) => {
    const accessInput: TAccessSelectionInput<typeof index[0]> = [
        deps[2],
        index[0],
    ];
    const access: TMaybeDeviceAccess = maybeAccessOf(...accessInput)[0];
    if (access !== null) {
        accessReconnect(deps, [access, index[0]]);
    }
    return [deps, index];
};

const availabilitySummaryFor: TAvailabilitySummaryFor = (...deps) =>
    (...input) => {
        const entry: TConnectionRegistryEntry<TDeviceSummary> = input[0];
        const session: TMaybeDeviceSession = maybeSessionOf(
            deps[0],
            input[2],
        )[0];
        const available: TTruth = sessionAvailable(session);
        const unavailable: TDeviceSummary = unavailableSummaryOf(
            entry[0],
        )[0];
        if (!available) {
            entry[0] = unavailable;
            entry[1] = null;
            deps[0][input[2]] = entry;
            deps[1](input[2]);
        }
        return [entry[0], deps, input];
    };

const availabilityResponseArmFor: TAvailabilityResponseArmFor = (
    ...deps
) => (...config) => {
    const summary: TDeviceSummary = deps[0][0](
        deps[1][0],
        config[0],
        deps[1][1],
    )[0];
    return [summary, deps[0], deps[1], config[0]];
};

const availabilityResponseFor: TAvailabilityResponseFor = (...deps) =>
    (...input) => {
        const config: TMaybeDevice = maybeDeviceOf(
            deps[1],
            input[1],
        )[0];
        const reason: Error = new Error("Unknown configured device");
        const configured: IAsyncPromise<TDeviceConfig> =
            config === null ? Promise.reject(reason) : Promise.resolve(config);
        const armDeps: TAvailabilityResponseArmDeps<
            typeof deps,
            typeof input
        > = [deps, input];
        const arm: TAvailabilityResponseArm<
            typeof deps,
            typeof input
        > = availabilityResponseArmFor(...armDeps);
        return configured.then(arm);
    };

const availabilityResponseSelect: TAvailabilityResponseSelect = (
    ...response
) => response[0][0];

const availabilityReplyFor: TAvailabilityReplyFor = (...query) =>
    (...summary) => [summary[0], query];

const transferReplyFor: TTransferReplyFor = (...query) =>
    (...result) => [result[0], query];

const progressSend: TEffectSink<
    TCell<IProgressEventListener>,
    TCell<TTransferProgress>
> = (...state) => {
    state[0][0](state[1][0]);
    return state;
};

const transferPendingClearWireOf: TEffectWireOf<
    TTransferPendingClearDeps
> = (...deps) => [
    function () {
        deps[0][deps[1]] = FALSE;
    },
    deps,
];

const transferStartFor: TTransferStartFor = (...deps) => (...input) => {
    deps[0][input[1]] = TRUE;
    const progress: TProgressSendWire = [progressSend, [input[2]]];
    const clear: TEffectWire<TTransferPendingClearDeps> =
        transferPendingClearWireOf(deps[0], input[1]);
    const response: IAsyncPromise<TTransferResult> = downloadConnected(
        input[0],
        deps[1],
        input[1],
        progress,
    ).finally(clear[0]).then(downloadResultSelect);
    return [response, deps, input];
};

const transferFailureMessageOf: TTransferFailureMessageOf = (...session) => [
    session[0] === null
        ? "Device is unavailable"
        : "Transfer already in progress",
    session[0],
];

const loginSuccessReplyFor: TLoginSuccessReplyFor = (...query) =>
    (...updated) => {
        const session: TAuthSession = authSessionSelect(
            updated[0][1][0],
        );
        return [authSuccessOf(session[0]), query[0]];
    };

const loginFailureReplyFor: TLoginFailureReplyFor = (...query) =>
    (...reason) => [authFailureOf(reason[0])[0], query[0]];

const trustedSelection: TTrustedSelection = (...input) => input[1]
    ? input[0]
    : null;

const authenticationPresent: TAuthenticationPresent = (
    ...state
) => state[0] !== null;

const configuredHandlerFor: TConfiguredHandlerFor = (...deps) => (...input) => {
    const summaries: TDeviceSummaries = registrySummariesOf(
        deps[0],
    )[0];
    const trusted: TTruth = authenticationPresent(...deps[1]);
    const reason: Error = new Error("Authentication required");
    const reply: TConfiguredReply<typeof input[1], TDeviceSummaries> = [
        summaries,
        input[1],
    ];
    return trusted
        ? Promise.resolve(reply)
        : Promise.reject(reason);
};

const availabilityHandlerFor: TAvailabilityHandlerFor = (...deps) => (...input) => {
    const index: TDeviceIndex = Number(input[1][0]);
    const entry: TMaybeRegistryEntry = maybeRegistryEntryOf(
        deps[0],
        index,
    )[0];
    const reason: Error = new Error("Unknown configured device");
    const trusted: TTruth = authenticationPresent(...deps[1]);
    const selected: TMaybeRegistryEntry = trustedSelection(
        entry,
        trusted,
    );
    const responseWire: TAvailabilityResponsePromise = selected === null
        ? Promise.reject(reason)
        : deps[2](selected, index);
    const response: IAsyncPromise<TDeviceSummary> = responseWire.then(
        availabilityResponseSelect,
    );
    const reply: TAvailabilityReplyArm<typeof input[1]> =
        availabilityReplyFor(...input[1]);
    return response.then(reply);
};

const startHandlerFor: TStartHandlerFor = (...deps) => (...input) => {
    const index: TDeviceIndex = Number(input[1][0]);
    const session: TMaybeDeviceSession = maybeSessionOf(
        deps[0],
        index,
    )[0];
    const trusted: TTruth = authenticationPresent(...deps[1]);
    const selected: TMaybeDeviceSession = trustedSelection(
        session,
        trusted,
    );
    const pending: TTruth = Boolean(deps[2][index]);
    const ready: TMaybeDeviceSession = trustedSelection(
        selected,
        !pending,
    );
    const failure: TTransferResult = failureOf(
        transferFailureMessageOf(selected)[0],
    );
    const response: IAsyncPromise<TTransferResult> = ready === null
        ? Promise.resolve(failure)
        : deps[3](ready, index, input[0])[0];
    const reply: TTransferReplyArm<typeof input[1]> =
        transferReplyFor(...input[1]);
    return response.then(reply);
};

const loginHandlerFor: TLoginHandlerFor = (...deps) => (...input) => {
    const authenticated: IAsyncPromise<TAuthenticatedWire<
        typeof input[1],
        TVaultAccount
    >> = authenticate(...input[1]);
    const updated: IAsyncPromise<TUpdatedAuthentication> =
        authenticated.then(deps[0]);
    const success: ReturnType<TLoginSuccessReplyFor> =
        loginSuccessReplyFor(...input[1]);
    const failure: ReturnType<TLoginFailureReplyFor> =
        loginFailureReplyFor(...input[1]);
    const reply: IAsyncPromise<TLoginReply<
        typeof input[1],
        TLoginResult
    >> = updated.then(success, failure);
    return reply;
};

const closeEntry: TCloseEntry = (...entry) => {
    const close: TEffectWire<TCell<TMaybeDeviceSession>> =
        maybeSessionCloseWireOf(entry[0][1]?.[1] ?? null);
    close[0]();
    return entry;
};

const closeCollectorWireOf: TEffectWireOf<TCell<TConnectionRegistry>> = (
    ...deps
) => [
    function () {
        deps[0].forEach(closeEntry);
    },
    deps,
];

const createCollector: TCreateCollector = () => {
    const configuredSummaries: TDeviceSummaries = configurationSummariesOf(
        CONFIG.devices,
    );

    const connectionRegistry: TConnectionRegistry =
        configuredSummaries.map(registryEntryOf);

    const connectionPendings: TConnectionPendings =
        configuredSummaries.map(connectionPendingOf);

    const transferPendings: TConnectionPendings = Array<TTruth>(
        configuredSummaries.length,
    ).fill(FALSE);

    const deviceAccessState: TDeviceAccessState = [[]];

    const authState: TAuthState = [null];

    const connectionRefreshUpdateDeps: TConnectionRefreshUpdateDeps = [
        connectionRegistry,
        connectionPendings,
    ];

    const connectionRefreshUpdate: TConnectionRefreshUpdate<
        TConnectionRefreshUpdateDeps
    > = connectionRefreshUpdateFor(...connectionRefreshUpdateDeps);

    const connectionRefreshAttachDeps: TConnectionRefreshAttachDeps = [
        connectionRefreshUpdate,
    ];

    const connectionRefreshAttach: TConnectionRefreshAttach<
        TConnectionRefreshAttachDeps
    > = connectionRefreshAttachFor(...connectionRefreshAttachDeps);

    const accessStartDeps: TAccessStartDeps = [
        connectionRegistry,
        connectionPendings,
        connectionRefreshAttach,
        configuredSummaries,
    ];

    const accessStart: TAccessStart<TAccessStartDeps> = accessStartFor(
        ...accessStartDeps
    );

    const authenticatedUpdateDeps: TAuthenticatedUpdateDeps = [
        authState,
        deviceAccessState,
        CONFIG.devices,
        accessStart,
    ];

    const authenticatedUpdate: TAuthenticatedUpdate<
        TAuthenticatedUpdateDeps
    > = authenticatedUpdateFor(...authenticatedUpdateDeps);

    const reconnectDeps: TReconnectDeps = [
        connectionPendings,
        connectionRefreshAttach,
        deviceAccessState,
    ];

    const reconnect: TReconnect<TReconnectDeps> = reconnectFor(
        ...reconnectDeps
    );

    const availabilitySummaryDeps: TAvailabilitySummaryDeps = [
        connectionRegistry,
        reconnect,
    ];

    const availabilitySummary: TAvailabilitySummary<
        TAvailabilitySummaryDeps
    > = availabilitySummaryFor(...availabilitySummaryDeps);

    const availabilityResponseDeps: TAvailabilityResponseDeps = [
        availabilitySummary,
        CONFIG.devices,
    ];

    const availabilityResponse: TAvailabilityResponse<
        TAvailabilityResponseDeps
    > =
        availabilityResponseFor(...availabilityResponseDeps);

    const transferStartDeps: TTransferStartDeps = [
        transferPendings,
        CONFIG.downloadLocation,
    ];

    const transferStart: TTransferStart<TTransferStartDeps> =
        transferStartFor(...transferStartDeps);

    const collector: TCollector = [
        configuredHandlerFor(connectionRegistry, authState),
        availabilityHandlerFor(connectionRegistry, authState, availabilityResponse),
        startHandlerFor(connectionRegistry, authState, transferPendings, transferStart),
        loginHandlerFor(authenticatedUpdate),
        closeCollectorWireOf(connectionRegistry)[0],
    ];
    return collector;
};

export { createCollector };
