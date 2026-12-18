import type {
    TTerminal, TResumeFirst, TResumeSecond, TSettleTerminal,
    TSettleFirst, TSettleSecond, TSettleFinally,
    TTraceList, TOutcomeList, TRequestList, TCompletion, TImmediateState,
    TInitial, TSettled, TAppend, TCompleted, TStartRequest, TCompletedSuccess,
    TBeginNext, TFinallyYield, TBodyNext, TBodyAbrupt, TBodyRequest,
    TFinallyNext, TFinallyRequest, TResumable, TAfterStart, TEnqueueIdle,
    TEnqueueActive, TEnqueue, TSettleAwait, TSettleEnd,
    TSettleAfterSecond, TSettleAfterFirst, TSettle, TDrainCons,
    TDrainActive, TDrain, TTraceOf,
} from "./generator.types.ts";

const put: TAppend = (...xs) => xs[0][0] === "nil"
    ? ["cons", xs[1], ["nil"]]
    : ["cons", xs[0][1], put(xs[0][2], xs[1])];

const completedSuccess: TCompletedSuccess = (...xs) => [
    "active",
    [
        "terminal-success", xs[0][0],
        xs[0][1] === "return" ? xs[0][2] : "undefined",
    ],
    ["nil"], xs[1],
];

const completed: TCompleted = (...xs) => xs[0][1] === "throw"
    ? [
        "active", ["terminal-failure", xs[0][0], xs[0][2]],
        ["nil"], xs[1],
    ]
    : completedSuccess(xs[0], xs[1]);

const beginNext: TBeginNext = (...xs) => {
    const started: TTraceList = put(xs[1], ["start"]);
    const yielded: TTraceList = put(started, ["yield", "first"]);
    return ["active", ["yield-first", xs[0][0]], ["nil"], yielded];
};

const startRequest: TStartRequest = (...xs) => xs[0][1] === "next"
    ? beginNext(xs[0], xs[1])
    : completed(xs[0], xs[1]);

const finallyYield: TFinallyYield = (...xs) => {
    const entered: TTraceList = put(xs[2], ["finally-enter"]);
    return [
        "active", ["yield-finally", xs[0], xs[1]], ["nil"], entered,
    ];
};

const resumeFirst: TResumeFirst = (...xs) => {
    const resumed: TTraceList = put(xs[1], ["resume", xs[0][2]]);
    const yielded: TTraceList = put(resumed, ["yield", "second"]);
    return ["active", ["yield-second", xs[0][0]], ["nil"], yielded];
};

const resumeSecond: TResumeSecond = (...xs) => {
    const ended: TTraceList = put(xs[1], ["body-end"]);
    return [
        "active", ["await-finally", xs[0][0], "body-return"],
        ["nil"], ended,
    ];
};

const bodyNext: TBodyNext = (...xs) => xs[0][0] === "first"
    ? resumeFirst(xs[1], xs[2])
    : resumeSecond(xs[1], xs[2]);

const bodyAbrupt: TBodyAbrupt = (...xs) => xs[0][1] === "return"
    ? [
        "active", ["await-finally", xs[0][0], xs[0][2]],
        ["nil"], xs[1],
    ]
    : finallyYield(xs[0][0], ["throw", xs[0][2]], xs[1]);

const bodyRequest: TBodyRequest = (...xs) => xs[1][1] === "next"
    ? bodyNext(xs[0], xs[1], xs[2])
    : bodyAbrupt(xs[1], xs[2]);

const finallyNext: TFinallyNext = (...xs) => {
    const exited: TTraceList = put(xs[2], ["finally-exit"]);
    const phase: TTerminal<(typeof xs)[1][0]> = xs[0][0] === "return"
        ? ["terminal-success", xs[1][0], xs[0][1]]
        : ["terminal-failure", xs[1][0], xs[0][1]];
    return ["active", phase, ["nil"], exited];
};

const finallyRequest: TFinallyRequest = (...xs) =>
    xs[1][1] === "next"
        ? finallyNext(xs[0], xs[1], xs[2])
        : completed(xs[1], xs[2]);

const resumable: TResumable = (...xs) => xs[0][0] === "finally"
    ? finallyRequest(xs[0][1], xs[1], xs[2])
    : bodyRequest(xs[0], xs[1], xs[2]);

const afterStart: TAfterStart = (...xs) => xs[0][0] === "done"
    ? completed(xs[1], xs[2])
    : resumable(xs[0], xs[1], xs[2]);

const enqueueIdle: TEnqueueIdle = (...xs) => xs[0][1][0] === "start"
    ? startRequest(xs[1], xs[0][2])
    : afterStart(xs[0][1], xs[1], xs[0][2]);

const enqueueActive: TEnqueueActive = (...xs) => {
    const qs: TRequestList<(typeof xs)[1][0]> =
        put(xs[0][2], xs[1]);
    return ["active", xs[0][1], qs, xs[0][3]];
};

const enqueue: TEnqueue = (...xs) => xs[0][0] === "idle"
    ? enqueueIdle(xs[0], xs[1])
    : enqueueActive(xs[0], xs[1]);

const settleAwait: TSettleAwait = (...xs) => {
    const entered: TTraceList = put(xs[1], ["finally-enter"]);
    const completion: TCompletion = ["return", xs[0][2]];
    return [
        ["idle", ["finally", completion], entered],
        [xs[0][1], "fulfilled", "cleanup", false],
    ];
};

const settleTerminal: TSettleTerminal = (...xs) =>
    xs[0][0] === "terminal-success"
        ? [
            ["idle", ["done"], xs[1]],
            [xs[0][1], "fulfilled", xs[0][2], true],
        ]
        : [
            ["idle", ["done"], xs[1]],
            [xs[0][1], "rejected", xs[0][2]],
        ];

const settleEnd: TSettleEnd = (...xs) => xs[0][0] === "await-finally"
    ? settleAwait(xs[0], xs[1])
    : settleTerminal(xs[0], xs[1]);

const settleFinally: TSettleFinally = (...xs) => [
    ["idle", ["finally", xs[0][2]], xs[1]],
    [xs[0][1], "fulfilled", "cleanup", false],
];

const settleAfterSecond: TSettleAfterSecond = (...xs) =>
    xs[0][0] === "yield-finally"
        ? settleFinally(xs[0], xs[1])
        : settleEnd(xs[0], xs[1]);

const settleSecond: TSettleSecond = (...xs) => [
    ["idle", ["second"], xs[1]],
    [xs[0][1], "fulfilled", "second", false],
];

const settleAfterFirst: TSettleAfterFirst = (...xs) =>
    xs[0][0] === "yield-second"
        ? settleSecond(xs[0], xs[1])
        : settleAfterSecond(xs[0], xs[1]);

const settleFirst: TSettleFirst = (...xs) => [
    ["idle", ["first"], xs[1]],
    [xs[0][1], "fulfilled", "first", false],
];

const settle: TSettle = (...xs) => xs[0][0] === "yield-first"
    ? settleFirst(xs[0], xs[1])
    : settleAfterFirst(xs[0], xs[1]);

const drainCons: TDrainCons = (...xs) => {
    const active: TImmediateState<(typeof xs)[0][1][0]> =
        enqueueIdle(xs[1], xs[0][1]);
    const settled: TSettled<(typeof xs)[0][1][0]> =
        settle(active[1], active[3]);
    const outcomes: TOutcomeList<(typeof xs)[0][1][0]> =
        put(xs[2], settled[1]);
    return xs[0][2][0] === "nil"
        ? [settled[0], outcomes]
        : drainCons(xs[0][2], settled[0], outcomes);
};

const drainActive: TDrainActive = (...xs) => {
    const settled: TSettled<(typeof xs)[0][1][1]> =
        settle(xs[0][1], xs[0][3]);
    const outcomes: TOutcomeList<(typeof xs)[0][1][1]> =
        put(xs[1], settled[1]);
    return xs[0][2][0] === "nil"
        ? [settled[0], outcomes]
        : drainCons(xs[0][2], settled[0], outcomes);
};

const drain: TDrain = (...xs) => xs[0][0] === "idle"
    ? [xs[0], xs[1]]
    : drainActive(xs[0], xs[1]);

const trace: TTraceOf = (...xs) => xs[0][0] === "idle"
    ? xs[0][2]
    : xs[0][3];

const initial: TInitial = ["idle", ["start"], ["nil"]];

export { initial, enqueue, drain, trace };
