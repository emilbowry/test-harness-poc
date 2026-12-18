import { transferApi } from "../transport/transport.js";
import { useEffect, useState } from "react";
import {
    AVAILABLE,
    FALSE,
    TRUE,
    ZERO,
} from "../../shared/contracts/contracts.js";
import type {
    IDependencies,
    TCell,
    TDeviceSummaries,
    TDeviceSummary,
    TEffectWire,
    TEffectWireOf,
    TEffectSink,
    TLoginResult,
    TMaybeTransferResult,
    TMaybeTransferProgress,
    TMaybeNumber,
    TTextPair,
    TTruth,
    TTransferPhase,
    TTransferProgress,
    TTransferProgresses,
} from "../../shared/contracts/contracts.js";
import { Button } from "../../ui-library/button/button.js";
import type {
    IAnyElement,
    IChildrenComponent,
} from "../../ui-library/react/react.interfaces.js";
import {
    StatusDotAvailable,
    StatusDotUnavailable,
} from "../../ui-library/status-dot/status-dot.js";
import { Surface } from "../../ui-library/surface/surface.js";
import { TextInput } from "../../ui-library/text-input/text-input.js";
import {
    ACTIVE_TRANSFER_PHASES,
    AVAILABILITY_REFRESH,
    BODY_CSS,
    BYTE_SCALES,
    TRANSFER_PHASE_NAMES,
    TRANSFER_PHASES,
} from "./app.consts.js";
import {
    CONTENT,
    DEVICE_LIST,
    DEVICE_ROWS,
    DEVICE_ROW_MAIN,
    DEVICE_STATUS,
    DEVICE_TITLE,
    LOGIN_ERROR,
    LOGIN_CONTENT,
    LOGIN_FIELD,
    LOGIN_FORM,
    LOGIN_HINT,
    LOGIN_LABEL,
    LOGIN_PANEL,
    LOGIN_SHELL,
    PATH,
    PROGRESS_BAR,
    PROGRESS_PANEL,
    PROGRESS_TEXT,
    SHELL,
    STATUS_PANEL,
} from "./app.styles.js";
import type {
    TAppStatus,
    TArrayBoundaryOf,
    TBoundaryDecoded,
    TAppView,
    TAppViewState,
    TAvailabilityReplyDeps,
    TAvailabilityReplyHandler,
    TAvailabilityReplyHandlerFor,
    TAvailabilityRefreshDeps,
    TAvailabilityStart,
    TAvailabilityStartDeps,
    TAvailabilityStartFor,
    TConfiguredReplyDeps,
    TConfiguredReplyHandler,
    TConfiguredReplyHandlerFor,
    TControlDeps,
    TDeviceControl,
    TDeviceAction,
    TDeviceControlFor,
    TDeviceControlRenderer,
    TDeviceControls,
    TDeviceElements,
    TDevicesState,
    TEditDeps,
    TEditHandler,
    TEditHandlerFor,
    TIdentityState,
    TLogin,
    TLoginDeps,
    TLoginError,
    TLoginReplyDeps,
    TLoginReplyHandler,
    TLoginReplyHandlerFor,
    TLoginViewComponent,
    TLoginViewState,
    TMaybeIdentity,
    TMaybeText,
    TMaybeTextState,
    TMaybeNumberBoundaryOf,
    TMaybeNumberTextOf,
    TMaybeNumberTextWire,
    TMaybeTextBoundaryOf,
    TNumberBoundaryOf,
    TNumberBoundaryValue,
    TByteScaleFold,
    TByteScaleFoldState,
    TByteScaleOf,
    TByteScaleWire,
    TByteTextOf,
    TByteTextWire,
    TNumberTextWire,
    TScaledByteOf,
    TScaledByteWire,
    TPhaseBoundaryOf,
    TPhaseEntryAt,
    TMaybeTransferPhaseEntry,
    TProgressActive,
    TProgressListenerDeps,
    TProgressListener,
    TProgressListenerFor,
    TProgressOf,
    TProgressReplacement,
    TProgressReplacementFor,
    TProgressMatches,
    TMaybeTransferPhase,
    TProgressState,
    TProgressSubscribeDeps,
    TProgressSubscribeEffect,
    TProgressSubscribeEffectOf,
    TReplaceProgress,
    TReplaceProgressFor,
    TReplaceSummary,
    TReplaceSummaryFor,
    TResultComponent,
    TResultReplyDeps,
    TResultReplyHandler,
    TResultReplyHandlerFor,
    TResultState,
    TStartDeps,
    TStatusResultComponent,
    TStatusState,
    TSubscribeDeps,
    TSubmitDeps,
    TSubmitHandler,
    TSubmitHandlerFor,
    TSummaryComponent,
    TSummaryReplacement,
    TSummaryReplacementFor,
    TTextState,
    TTransferStatus,
    TTransferProgressComponent,
    TTransferProgressValueComponent,
    TInitialProgressOf,
    TTruthState,
} from "./app.types.js";

const arrayBoundaryOf: TArrayBoundaryOf = (...input) => [
    Array.isArray(input[0])
        ? input[0]
        : Array.of<IDependencies[number]>(),
    input[0],
];

const numberBoundaryOf: TNumberBoundaryOf = (...input) => {
    const valid: TTruth = typeof input[0] === "number";
    const value: TNumberBoundaryValue<typeof input[0]> =
        valid ? Number(input[0]) : ZERO;
    return [value, valid, input[0]];
};

const maybeNumberBoundaryOf: TMaybeNumberBoundaryOf = (...input) => {
    const numeric: TTruth = typeof input[0] === "number";
    const nullable: TTruth = input[0] === null;
    const valid: TTruth = [numeric, nullable].some(Boolean);
    const value: TMaybeNumber = numeric ? Number(input[0]) : null;
    return [value, valid, input[0]];
};

const maybeTextBoundaryOf: TMaybeTextBoundaryOf = (...input) => {
    const textual: TTruth = typeof input[0] === "string";
    const nullable: TTruth = input[0] === null;
    const valid: TTruth = [textual, nullable].some(Boolean);
    const value: TMaybeText = textual ? String(input[0]) : null;
    return [value, valid, input[0]];
};

const phaseEntryAt: TPhaseEntryAt = (...index) => [
    TRANSFER_PHASES[index[0]] ?? null,
    index[0],
];

const phaseBoundaryOf: TPhaseBoundaryOf = (...input) => {
    const phaseIndex: TNumberBoundaryValue<typeof input[0]> =
        TRANSFER_PHASE_NAMES.indexOf(input[0]);
    const entry: TMaybeTransferPhaseEntry = phaseEntryAt(
        phaseIndex,
    )[0];
    const valid: TTruth = entry !== null;
    const value: TTransferPhase = entry === null ? "failed" : entry[1];
    return [value, valid, input[0]];
};

const progressOf: TProgressOf = (...input) => {
    const candidate: IDependencies = arrayBoundaryOf(input[0])[0];
    const index: TBoundaryDecoded<number, typeof candidate[0]> =
        numberBoundaryOf(candidate[0]);
    const phase: TBoundaryDecoded<TTransferPhase, typeof candidate[1]> =
        phaseBoundaryOf(candidate[1]);
    const completedFiles: TBoundaryDecoded<number, typeof candidate[2]> =
        numberBoundaryOf(candidate[2]);
    const totalFiles: TBoundaryDecoded<number, typeof candidate[3]> =
        numberBoundaryOf(candidate[3]);
    const completedBytes: TBoundaryDecoded<number, typeof candidate[4]> =
        numberBoundaryOf(candidate[4]);
    const totalBytes: TBoundaryDecoded<number, typeof candidate[5]> =
        numberBoundaryOf(candidate[5]);
    const currentFile: TBoundaryDecoded<TMaybeText, typeof candidate[6]> =
        maybeTextBoundaryOf(candidate[6]);
    const speed: TBoundaryDecoded<number, typeof candidate[7]> =
        numberBoundaryOf(candidate[7]);
    const eta: TBoundaryDecoded<TMaybeNumber, typeof candidate[8]> =
        maybeNumberBoundaryOf(candidate[8]);
    const valid: TTruth = [
        index[1],
        phase[1],
        completedFiles[1],
        totalFiles[1],
        completedBytes[1],
        totalBytes[1],
        currentFile[1],
        speed[1],
        eta[1],
    ].every(Boolean);
    const progress: TMaybeTransferProgress = valid
        ? [
            index[0],
            phase[0],
            completedFiles[0],
            totalFiles[0],
            completedBytes[0],
            totalBytes[0],
            currentFile[0],
            speed[0],
            eta[0],
        ]
        : null;
    return [progress, input[0]];
};

const progressReplacementFor: TProgressReplacementFor = (...progress) =>
    (...current) => progressMatches(current[0], progress[0])
        ? progress[0]
        : current[0];

const progressMatches: TProgressMatches = (...input) =>
    input[0] === null ? FALSE : input[0][0] === input[1][0];

const replaceProgressFor: TReplaceProgressFor = (...progress) =>
    (...progresses) => {
        const replace: TProgressReplacement<typeof progress[0]> =
            progressReplacementFor(...progress);
        const replaced: Array<TMaybeTransferProgress> =
            progresses[0].map(replace);
        replaced[progress[0][0]] = progress[0];
        return replaced;
    };

const progressUpdate: TEffectSink<
    TProgressListenerDeps,
    TCell<TTransferProgress>
> = (...state) => {
    const replace: TReplaceProgress<typeof state[1][0]> =
        replaceProgressFor(state[1][0]);
    state[0][0](replace);
    return state;
};

const progressListenerFor: TProgressListenerFor = (...deps) =>
    (...input) => {
        const progress: TMaybeTransferProgress = progressOf(input[0])[0];
        if (progress !== null) {
            progressUpdate(deps, [progress]);
        }
        return [deps, input];
    };

const progressSubscribeEffectOf: TProgressSubscribeEffectOf = (...deps) => [
    function () {
        return transferApi.progress(deps[0]);
    },
    deps,
];

const initialProgressOf: TInitialProgressOf = (...summary) => [
    [
        summary[0][0],
        "scanning",
        ZERO,
        ZERO,
        ZERO,
        ZERO,
        null,
        ZERO,
        null,
    ],
    summary[0],
];

const progressActive: TProgressActive = (...progress) => {
    const phase: TMaybeTransferPhase = progress[0] === null
        ? null
        : progress[0][1];
    return ACTIVE_TRANSFER_PHASES.includes(phase);
};

const byteScaleFold: TByteScaleFold = (...step) => {
    const selected: TByteScaleFoldState<typeof step[0][0]> =
        step[0][0] >= step[1][0]
            ? [step[0][0], step[1]]
            : step[0];
    return selected;
};

const byteScaleOf: TByteScaleOf = (...value) => {
    const seed: TByteScaleFoldState<typeof value[0]> = [
        value[0],
        BYTE_SCALES[0],
    ];
    const selected: TByteScaleFoldState<typeof value[0]> =
        BYTE_SCALES.reduce(byteScaleFold, seed);
    return [selected[1], value[0]];
};

const scaledByteOf: TScaledByteOf = (...input) => [
    input[0] / input[1][0],
    input[0],
    input[1],
];

const byteTextOf: TByteTextOf = (...value) => {
    const scale: TByteScaleWire<typeof value[0]> = byteScaleOf(value[0]);
    const scaled: TScaledByteWire<typeof value[0], typeof scale[0]> =
        scaledByteOf(value[0], scale[0]);
    const digits: TNumberTextWire<typeof scaled[0]> = [
        scaled[0].toFixed(scale[0][2]),
        scaled[0],
    ];
    const formatted: TByteTextWire<typeof value[0]> = [
        `${digits[0]} ${scale[0][1]}`,
        value[0],
        scale[0],
    ];
    return formatted;
};

const etaTextOf: TMaybeNumberTextOf = (...value) => {
    const formatted: TMaybeNumberTextWire<typeof value[0]> = [
        value[0] === null ? "--" : `${value[0]} s`,
        value[0],
    ];
    return formatted;
};

const ProgressCurrentFile: TTransferProgressValueComponent = (...props) =>
    props[0].progress[6] === null
        ? <></>
        : <p style={PATH}>Current: {props[0].progress[6]}</p>;

const ProgressBar: TTransferProgressValueComponent = (...props) => (
    <progress
        style={PROGRESS_BAR}
        value={props[0].progress[4]}
        max={props[0].progress[5]}
        aria-label={`${props[0].progress[1]} transfer progress`}
    />
);

const ProgressSummary: TTransferProgressValueComponent = (...props) => {
    const progress: TTransferProgress = props[0].progress;
    const completed: TByteTextWire<typeof progress[4]> =
        byteTextOf(progress[4]);
    const total: TByteTextWire<typeof progress[5]> =
        byteTextOf(progress[5]);
    const speed: TByteTextWire<typeof progress[7]> =
        byteTextOf(progress[7]);
    const eta: TMaybeNumberTextWire<typeof progress[8]> =
        etaTextOf(progress[8]);
    return (
        <p style={PROGRESS_TEXT}>
            {progress[2]}/{progress[3]} files · {completed[0]}/
            {total[0]} · {speed[0]}/s · ETA {eta[0]}
        </p>
    );
};

const TransferProgressContent: TTransferProgressValueComponent = (
    ...props
) => (
    <div style={PROGRESS_PANEL}>
        <ProgressBar progress={props[0].progress} />
        <ProgressSummary progress={props[0].progress} />
        <ProgressCurrentFile progress={props[0].progress} />
    </div>
);

const TransferProgressView: TTransferProgressComponent = (...props) =>
    props[0].progress === null
        ? <></>
        : <TransferProgressContent progress={props[0].progress} />;

const loginReplyHandlerFor: TLoginReplyHandlerFor = (...deps) =>
    (...reply) => {
        const result: TLoginResult = reply[0][0];
        if (result[0]) {
            deps[0](result[1]);
            deps[1](FALSE);
            deps[2](null);
        } else {
            deps[0](null);
            deps[1](FALSE);
            deps[2](result[2]);
        }
        return [deps, reply];
    };

const loginWireOf: TEffectWireOf<TLoginDeps> = (...deps) => [
    function () {
        deps[2](TRUE);
        deps[3](null);
        const replyDeps: TLoginReplyDeps = [deps[1], deps[2], deps[3]];
        const receive: TLoginReplyHandler<TLoginReplyDeps> =
            loginReplyHandlerFor(...replyDeps);
        transferApi.login(...deps[0]).then(receive);
    },
    deps,
];

const submitHandlerFor: TSubmitHandlerFor = (...deps) => (...event) => {
    event[0].preventDefault();
    deps[0][0]();
    return [deps, event];
};

const editHandlerFor: TEditHandlerFor = (...deps) => (...event) => {
    deps[0](event[0].currentTarget.value);
    return [deps, event];
};

const LoginErrorMessage: TLoginError = (...props) =>
    props[0].error === null
        ? <></>
        : <p style={LOGIN_ERROR}>{props[0].error}</p>;

const LOGIN_HEADING: IAnyElement = (
    <header>
        <h1>Sign in</h1>
        <p>Unlock the device credentials stored in this application.</p>
    </header>
);

const UsernameField: TLoginViewComponent = (...props) => (
    <label style={LOGIN_FIELD} htmlFor="username">
        <span style={LOGIN_LABEL}>Username</span>
        <TextInput
            id="username"
            name="username"
            autoComplete="username"
            value={props[0].state[0][0]}
            onChange={props[0].state[5]}
            disabled={props[0].state[2][0]}
            required
        />
    </label>
);

const PasswordField: TLoginViewComponent = (...props) => (
    <label style={LOGIN_FIELD} htmlFor="password">
        <span style={LOGIN_LABEL}>Password</span>
        <TextInput
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            value={props[0].state[1][0]}
            onChange={props[0].state[6]}
            disabled={props[0].state[2][0]}
            required
        />
    </label>
);

const LoginForm: TLoginViewComponent = (...props) => (
    <form style={LOGIN_FORM} onSubmit={props[0].state[4]}>
        <UsernameField state={props[0].state} />
        <PasswordField state={props[0].state} />
        <Button type="submit" disabled={props[0].state[2][0]}>
            Sign in
        </Button>
        <LoginErrorMessage error={props[0].state[3][0]} />
    </form>
);

const LOGIN_HINT_ELEMENT: IAnyElement = (
    <p style={LOGIN_HINT}>
        Test accounts: admin / admin-test-password or operator /
        operator-test-password.
    </p>
);

const LoginSurface: TLoginViewComponent = (...props) => (
    <Surface>
        {LOGIN_HEADING}
        <LoginForm state={props[0].state} />
        {LOGIN_HINT_ELEMENT}
    </Surface>
);

const LoginPanel: TLoginViewComponent = (...props) => (
    <div style={LOGIN_PANEL}>
        <LoginSurface state={props[0].state} />
    </div>
);

const LoginContent: TLoginViewComponent = (...props) => (
    <div style={LOGIN_CONTENT}>
        <LoginPanel state={props[0].state} />
    </div>
);

const Login: TLogin = (...props) => {
    const username: TTextState = useState<string>("");
    const password: TTextState = useState<string>("");
    const busy: TTruthState = useState<TTruth>(FALSE);
    const error: TMaybeTextState = useState<TMaybeText>(null);
    const credentials: TTextPair = [username[0], password[0]];
    const login: TEffectWire<TLoginDeps> = loginWireOf(
        credentials,
        props[0].setIdentity,
        busy[1],
        error[1],
    );
    const submit: TSubmitHandler<TSubmitDeps> = submitHandlerFor(login);
    const editUsername: TEditHandler<TEditDeps> =
        editHandlerFor(username[1]);
    const editPassword: TEditHandler<TEditDeps> =
        editHandlerFor(password[1]);
    const state: TLoginViewState = [
        username,
        password,
        busy,
        error,
        submit,
        editUsername,
        editPassword,
    ];
    return (
        <main style={LOGIN_SHELL}>
            <style>{BODY_CSS}</style>
            <LoginContent state={state} />
        </main>
    );
};

const resultReplyHandlerFor: TResultReplyHandlerFor = (...deps) =>
    (...reply) => {
        const status: TAppStatus = reply[0][0][0]
            ? "success"
            : "error";
        deps[1](reply[0][0]);
        deps[0](status);
        return [deps, reply];
    };

const summaryReplacementFor: TSummaryReplacementFor = (...replacement) =>
    (...current) => current[0][0] === replacement[0][0]
        ? replacement[0]
        : current[0];

const replaceSummaryFor: TReplaceSummaryFor = (...replacement) =>
    (...devices) => {
        const replace: TSummaryReplacement<typeof replacement[0]> =
            summaryReplacementFor(...replacement);
        return devices[0].map(replace);
    };

const availabilityReplyHandlerFor: TAvailabilityReplyHandlerFor = (...deps) =>
    (...reply) => {
        const replace: TReplaceSummary<typeof reply[0][0]> =
            replaceSummaryFor(reply[0][0]);
        deps[0](replace);
        return [deps, reply];
    };

const availabilityStartFor: TAvailabilityStartFor = (...deps) =>
    (...summary) => {
        transferApi.availability(summary[0][0]).then(deps[0]);
        return [deps, summary];
    };

const availabilityRefreshWireOf: TEffectWireOf<
    TAvailabilityRefreshDeps
> = (...deps) => [
    function () {
        deps[0].forEach(deps[1]);
    },
    deps,
];

const configuredReplyHandlerFor: TConfiguredReplyHandlerFor = (...deps) =>
    (...reply) => {
        deps[0](reply[0][0]);
        deps[1]("idle");
        const refresh: TEffectWire<TAvailabilityRefreshDeps> =
            availabilityRefreshWireOf(reply[0][0], deps[2]);
        refresh[0]();
        window.setInterval(refresh[0], AVAILABILITY_REFRESH[0]);
        return [deps, reply];
    };

const subscribeWireOf: TEffectWireOf<TSubscribeDeps> = (...deps) => [
    function () {
        const replyDeps: TAvailabilityReplyDeps = [deps[0]];
        const receiveAvailability: TAvailabilityReplyHandler<
            TAvailabilityReplyDeps
        > = availabilityReplyHandlerFor(...replyDeps);
        const startDeps: TAvailabilityStartDeps = [receiveAvailability];
        const startAvailability: TAvailabilityStart<
            TAvailabilityStartDeps
        > = availabilityStartFor(...startDeps);
        const configuredDeps: TConfiguredReplyDeps = [
            deps[0],
            deps[1],
            startAvailability,
        ];
        const receiveConfigured: TConfiguredReplyHandler<
            TConfiguredReplyDeps
        > = configuredReplyHandlerFor(...configuredDeps);
        transferApi.configured("configured").then(
            receiveConfigured,
        );
    },
    deps,
];

const startWireOf: TEffectWireOf<TStartDeps> = (...deps) => [
    function () {
        deps[0]("transferring");
        deps[1](null);
        deps[2](deps[4][1]);
        const progress: TTransferProgress = initialProgressOf(deps[4])[0];
        const replace: TReplaceProgress<typeof progress> =
            replaceProgressFor(progress);
        deps[3](replace);
        const resultDeps: TResultReplyDeps = [deps[0], deps[1]];
        const receiveResult: TResultReplyHandler<TResultReplyDeps> =
            resultReplyHandlerFor(...resultDeps);
        transferApi.start(deps[4][0]).then(receiveResult);
    },
    deps,
];

const DeviceStatusDot: TSummaryComponent = (...props) =>
    props[0].summary[3] === AVAILABLE
        ? <StatusDotAvailable />
        : <StatusDotUnavailable />;

const DeviceAvailability: TSummaryComponent = (...props) => (
    <p style={DEVICE_STATUS}>
        <DeviceStatusDot summary={props[0].summary} />
        {props[0].summary[2].toUpperCase()} · {props[0].summary[3]}
    </p>
);

const DeviceDetails: TSummaryComponent = (...props) => (
    <div>
        <h3 style={DEVICE_TITLE}>{props[0].summary[1]}</h3>
        <DeviceAvailability summary={props[0].summary} />
    </div>
);

const DeviceAction: TDeviceAction = (...props) => (
    <div style={DEVICE_ROW_MAIN}>
        <DeviceDetails summary={props[0].summary} />
        <Button disabled={props[0].disabled} onClick={props[0].start[0]}>
            Collect logs
        </Button>
    </div>
);

const DeviceControl: TDeviceControl = (...props) => {
    const summary: TDeviceSummary = props[0].summary;
    const available: TTruth = summary[3] === AVAILABLE;
    const busy: TTruth = progressActive(props[0].progress);
    const disabled: TTruth = available ? busy : TRUE;
    const start: TEffectWire<TStartDeps> = startWireOf(
        props[0].setStatus,
        props[0].setResult,
        props[0].setTitle,
        props[0].setProgresses,
        summary,
    );
    return (
        <div
            style={DEVICE_ROWS[Number(available)]}
            aria-disabled={!available}
        >
            <DeviceAction summary={summary} disabled={disabled} start={start} />
            <TransferProgressView progress={props[0].progress} />
        </div>
    );
};

const deviceControlFor: TDeviceControlFor = (...deps) => (...summary) => {
    const progress: TMaybeTransferProgress =
        deps[3][summary[0][0]] ?? null;
    return (
        <DeviceControl
            key={summary[0][0]}
            summary={summary[0]}
            setStatus={deps[0]}
            setResult={deps[1]}
            setTitle={deps[2]}
            progress={progress}
            setProgresses={deps[4]}
        />
    );
};

const DeviceControls: TDeviceControls = (...props) => {
    const render: TDeviceControlRenderer<TControlDeps> = deviceControlFor(
        props[0].setStatus,
        props[0].setResult,
        props[0].setTitle,
        props[0].progresses,
        props[0].setProgresses,
    );
    const controls: TDeviceElements = props[0].devices.map(render);
    const content: IAnyElement = controls.length === ZERO
        ? <p>Testing configured connections…</p>
        : <div style={DEVICE_LIST}>{controls}</div>;
    return (
        <section aria-label="Configured devices">
            <h2>Configured devices</h2>
            {content}
        </section>
    );
};

const SuccessMessage: TResultComponent = (...props) => (
    <div>
        <p>Downloaded {props[0].result[2]} files.</p>
        <p style={PATH}>Output: {props[0].result[1]}</p>
    </div>
);

const FailureMessage: TResultComponent = (...props) => (
    <p>Transfer failed: {props[0].result[3]}</p>
);

const ResultMessage: TResultComponent = (...props) =>
    props[0].result[0]
        ? <SuccessMessage result={props[0].result} />
        : <FailureMessage result={props[0].result} />;

const MaybeResultMessage: TStatusResultComponent = (...props) =>
    props[0].result === null
        ? <p>No transfer started.</p>
        : <ResultMessage result={props[0].result} />;

const StatusMessage: TStatusResultComponent = (...props) =>
    props[0].status === "checking"
        ? <p>Testing configured connections.</p>
        : <MaybeResultMessage {...props[0]} />;

const TitleMessage: TTransferStatus = (...props) =>
    props[0].title === null
        ? <></>
        : <p>Device: {props[0].title}</p>;

const StatusSurface: IChildrenComponent = (...props) => (
    <div style={STATUS_PANEL}>
        <Surface>{props[0].children}</Surface>
    </div>
);

const TransferStatus: TTransferStatus = (...props) => (
    <StatusSurface>
        <h2>Status: {props[0].status}</h2>
        <TitleMessage {...props[0]} />
        <StatusMessage
            status={props[0].status}
            result={props[0].result}
        />
    </StatusSurface>
);

const Header: IChildrenComponent = (...props) => (
    <header>
        <h1>Remote file collector</h1>
        <p>Collect configured logs from available devices.</p>
        {props[0].children}
    </header>
);

const AppContent: TAppView = (...props) => (
    <div style={CONTENT}>
        <Header />
        <DeviceControls
            devices={props[0].state[2][0]}
            setStatus={props[0].state[0][1]}
            setResult={props[0].state[1][1]}
            setTitle={props[0].state[3][1]}
            progresses={props[0].state[4][0]}
            setProgresses={props[0].state[4][1]}
        />
        <TransferStatus
            status={props[0].state[0][0]}
            result={props[0].state[1][0]}
            title={props[0].state[3][0]}
        />
        {props[0].state[5]}
    </div>
);

const AppView: TAppView = (...props) => (
    <main style={SHELL}>
        <style>{BODY_CSS}</style>
        <AppContent state={props[0].state} />
    </main>
);

const CollectorApp: IChildrenComponent = (...props) => {
    const status: TStatusState = useState<TAppStatus>("checking");
    const result: TResultState = useState<TMaybeTransferResult>(null);
    const devices: TDevicesState = useState<TDeviceSummaries>([]);
    const title: TMaybeTextState = useState<TMaybeText>(null);
    const progresses: TProgressState = useState<TTransferProgresses>([]);
    const subscribe: TEffectWire<TSubscribeDeps> = subscribeWireOf(
        devices[1],
        status[1],
    );
    const listenerDeps: TProgressListenerDeps = [progresses[1]];
    const progressListener: TProgressListener<TProgressListenerDeps> =
        progressListenerFor(...listenerDeps);
    const progressSubscribeDeps: TProgressSubscribeDeps = [progressListener];
    const progressSubscribe: TProgressSubscribeEffect<
        TProgressSubscribeDeps
    > = progressSubscribeEffectOf(...progressSubscribeDeps);
    const viewState: TAppViewState = [
        status,
        result,
        devices,
        title,
        progresses,
        props[0].children,
    ];
    useEffect(...subscribe);
    useEffect(...progressSubscribe);
    return <AppView state={viewState} />;
};

const App: IChildrenComponent = (...props) => {
    const identity: TIdentityState = useState<TMaybeIdentity>(null);
    const view: IAnyElement = identity[0] === null
        ? <Login setIdentity={identity[1]} />
        : <CollectorApp>{props[0].children}</CollectorApp>;
    return view;
};

export { App };
