import type {
    TGetState, TPutState, TGetFile, TWithCounters, TWithTime,
    TScalar, TSpeed, TMeasure, TDue, TEnter, TBeginComplete,
    TBeginReport, TResumeClock, TResumeListener, TAtTime,
    TNumber, TBoolean, TState, TWorld, TFile, TProgress,
} from "./progress.types.ts";

const getState: TGetState = (...args) =>
    args[1] === "progress-a" ? args[0][0] : args[0][1];

const putState: TPutState = (...args) => args[1] === "progress-a"
    ? [args[2], args[0][1], args[0][2], args[0][3]]
    : [args[0][0], args[2], args[0][2], args[0][3]];

const getFile: TGetFile = (...args) =>
    args[1] === "file-a" ? args[0][2] : args[0][3];

const withCounters: TWithCounters = (...args) => [
    args[0][0], args[1], args[0][2], args[2], args[0][4],
    args[0][5], args[0][6], args[0][7],
];

const withTime: TWithTime = (...args) => [
    args[0][0], args[0][1], args[0][2], args[0][3], args[0][4],
    args[0][5], args[1], args[0][7],
];

const maxZero: TScalar = (...args) => args[0] <= 0 ? 0 : args[0];

const speed: TSpeed = (...args) => {
    const bytes: TNumber = args[0][3] + args[1][2];
    const elapsed: TNumber = args[2] - args[0][5];
    const scaled: TNumber = bytes * 1000;
    return elapsed > 0 ? scaled / elapsed : 0;
};

const measure: TMeasure = (...args) => {
    const bytes: TNumber = args[0][3] + args[1][2];
    const rate: TNumber = speed(args[0], args[1], args[2]);
    const remaining: TNumber = args[0][4] - bytes;
    const eta: TNumber = remaining / rate;
    const elapsed: TNumber = args[2] - args[0][7];
    const seconds: TNumber = elapsed / 1000;
    const duration: TNumber = maxZero(seconds);
    return [
        args[0][0], args[1][0], args[0][1], args[0][2], bytes,
        args[0][4], args[1][1], rate, rate > 0 ? eta : null, duration,
    ];
};

const due: TDue = (...args) => {
    const elapsed: TNumber = args[2] - args[1];
    const intervalDue: TBoolean = elapsed >= 250;
    return args[0][3] ? true : intervalDue;
};

const enter: TEnter = (...args) => {
    const state: TState = getState(args[0], args[1][0]);
    return [
        "request-clock", args[0],
        ["clock", args[1][2], ["reporter-deps", args[1]]],
        ["after-clock", args[1], args[2], state[6], args[3]],
    ];
};

const beginComplete: TBeginComplete = (...args) => {
    const state: TState = getState(args[0], args[1][0]);
    const files: TNumber = state[1] + 1;
    const counted: TState = withCounters(state, files, state[3]);
    const filesWritten: TWorld = putState(args[0], args[1][0], counted);
    const current: TState = getState(filesWritten, args[1][0]);
    const file: TFile = getFile(filesWritten, args[1][1]);
    const bytes: TNumber = current[3] + file[2];
    const sized: TState = withCounters(current, current[1], bytes);
    const bytesWritten: TWorld = putState(filesWritten, args[1][0], sized);
    return enter(bytesWritten, args[1][2],
        ["transferring", null, 0, true], ["count", args[2]]);
};

const beginReport: TBeginReport = (...args) =>
    enter(args[0], args[1], args[2], ["report"]);

const reportAt: TAtTime = (...args) => {
    const current: TState = getState(args[0], args[1][1][0]);
    const progress: TProgress = measure(current, args[1][2], args[2]);
    const timed: TState = withTime(current, args[2]);
    const written: TWorld = putState(args[0], args[1][1][0], timed);
    return [
        "request-listener", written,
        ["listener", args[1][1][1],
            ["listener-deps", args[1][1][1]], progress],
        ["after-listener", args[1][4]],
    ];
};

const resumeTime: TAtTime = (...args) => {
    const reportDue: TBoolean = due(args[1][2], args[1][3], args[2]);
    return reportDue ? reportAt(args[0], args[1], args[2])
        : ["done", args[0], args[1][4]];
};

const resumeClock: TResumeClock = (...args) => args[2][0] === "throw"
    ? ["raised", args[0], args[2][1]]
    : resumeTime(args[0], args[1], args[2][1]);

const resumeListener: TResumeListener = (...args) =>
    args[2][0] === "throw"
        ? ["raised", args[0], args[2][1]]
        : ["done", args[0], args[1][1]];

const increment: TScalar = (...args) => args[0] + 1;

export { beginComplete, beginReport, resumeClock, resumeListener, increment };
