import type {
    TLink, TActivePhase,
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

const link: TLink = (...parts) => ["cons", parts[0], parts[1]];

const append: TAppend = (...args) => args[0][0] === "nil"
    ? link(args[1], ["nil"])
    : ["cons", args[0][1], append(args[0][2], args[1])];

const completedSuccess: TCompletedSuccess = (...args) => [
    "active",
    [
        "terminal-success", args[0][0],
        args[0][1] === "return" ? args[0][2] : "undefined",
    ],
    ["nil"], args[1],
];

const completed: TCompleted = (...args) => args[0][1] === "throw"
    ? [
        "active", ["terminal-failure", args[0][0], args[0][2]],
        ["nil"], args[1],
    ]
    : completedSuccess(args[0], args[1]);

const beginNext: TBeginNext = (...args) => {
    const started: TTraceList = append(args[1], ["start"]);
    const yielded: TTraceList = append(started, ["yield", "first"]);
    return ["active", ["yield-first", args[0][0]], ["nil"], yielded];
};

const startRequest: TStartRequest = (...args) => args[0][1] === "next"
    ? beginNext(args[0], args[1])
    : completed(args[0], args[1]);

const finallyYield: TFinallyYield = (...args) => {
    const entered: TTraceList = append(args[2], ["finally-enter"]);
    return [
        "active", ["yield-finally", args[0], args[1]], ["nil"], entered,
    ];
};

const resumeFirst: TResumeFirst = (...args) => {
    const resumed: TTraceList = append(args[1], ["resume", args[0][2]]);
    const yielded: TTraceList = append(resumed, ["yield", "second"]);
    return ["active", ["yield-second", args[0][0]], ["nil"], yielded];
};

const resumeSecond: TResumeSecond = (...args) => {
    const ended: TTraceList = append(args[1], ["body-end"]);
    return [
        "active", ["await-finally", args[0][0], "body-return"],
        ["nil"], ended,
    ];
};

const bodyNext: TBodyNext = (...args) => args[0][0] === "first"
    ? resumeFirst(args[1], args[2])
    : resumeSecond(args[1], args[2]);

const bodyAbrupt: TBodyAbrupt = (...args) => args[0][1] === "return"
    ? [
        "active", ["await-finally", args[0][0], args[0][2]],
        ["nil"], args[1],
    ]
    : finallyYield(args[0][0], ["throw", args[0][2]], args[1]);

const bodyRequest: TBodyRequest = (...args) => args[1][1] === "next"
    ? bodyNext(args[0], args[1], args[2])
    : bodyAbrupt(args[1], args[2]);

const finallyNext: TFinallyNext = (...args) => {
    const exited: TTraceList = append(args[2], ["finally-exit"]);
    const phase: TTerminal<(typeof args)[1][0]> = args[0][0] === "return"
        ? ["terminal-success", args[1][0], args[0][1]]
        : ["terminal-failure", args[1][0], args[0][1]];
    return ["active", phase, ["nil"], exited];
};

const finallyRequest: TFinallyRequest = (...args) =>
    args[1][1] === "next"
        ? finallyNext(args[0], args[1], args[2])
        : completed(args[1], args[2]);

const resumable: TResumable = (...args) => args[0][0] === "finally"
    ? finallyRequest(args[0][1], args[1], args[2])
    : bodyRequest(args[0], args[1], args[2]);

const afterStart: TAfterStart = (...args) => args[0][0] === "done"
    ? completed(args[1], args[2])
    : resumable(args[0], args[1], args[2]);

const enqueueIdle: TEnqueueIdle = (...args) => args[0][1][0] === "start"
    ? startRequest(args[1], args[0][2])
    : afterStart(args[0][1], args[1], args[0][2]);

const enqueueActive: TEnqueueActive = (...args) => {
    const queue: TRequestList<(typeof args)[1][0]> =
        append(args[0][2], args[1]);
    const retained: TActivePhase<(typeof args)[1][0]> = args[0][1];
    return ["active", retained, queue, args[0][3]];
};

const enqueue: TEnqueue = (...args) => args[0][0] === "idle"
    ? enqueueIdle(args[0], args[1])
    : enqueueActive(args[0], args[1]);

const settleAwait: TSettleAwait = (...args) => {
    const entered: TTraceList = append(args[1], ["finally-enter"]);
    const completion: TCompletion = ["return", args[0][2]];
    return [
        ["idle", ["finally", completion], entered],
        [args[0][1], "fulfilled", "cleanup", false],
    ];
};

const settleTerminal: TSettleTerminal = (...args) =>
    args[0][0] === "terminal-success"
        ? [
            ["idle", ["done"], args[1]],
            [args[0][1], "fulfilled", args[0][2], true],
        ]
        : [
            ["idle", ["done"], args[1]],
            [args[0][1], "rejected", args[0][2]],
        ];

const settleEnd: TSettleEnd = (...args) => args[0][0] === "await-finally"
    ? settleAwait(args[0], args[1])
    : settleTerminal(args[0], args[1]);

const settleFinally: TSettleFinally = (...args) => [
    ["idle", ["finally", args[0][2]], args[1]],
    [args[0][1], "fulfilled", "cleanup", false],
];

const settleAfterSecond: TSettleAfterSecond = (...args) =>
    args[0][0] === "yield-finally"
        ? settleFinally(args[0], args[1])
        : settleEnd(args[0], args[1]);

const settleSecond: TSettleSecond = (...args) => [
    ["idle", ["second"], args[1]],
    [args[0][1], "fulfilled", "second", false],
];

const settleAfterFirst: TSettleAfterFirst = (...args) =>
    args[0][0] === "yield-second"
        ? settleSecond(args[0], args[1])
        : settleAfterSecond(args[0], args[1]);

const settleFirst: TSettleFirst = (...args) => [
    ["idle", ["first"], args[1]],
    [args[0][1], "fulfilled", "first", false],
];

const settle: TSettle = (...args) => args[0][0] === "yield-first"
    ? settleFirst(args[0], args[1])
    : settleAfterFirst(args[0], args[1]);

const drainCons: TDrainCons = (...args) => {
    const active: TImmediateState<(typeof args)[0][1][0]> =
        enqueueIdle(args[1], args[0][1]);
    const settled: TSettled<(typeof args)[0][1][0]> =
        settle(active[1], active[3]);
    const outcomes: TOutcomeList<(typeof args)[0][1][0]> =
        append(args[2], settled[1]);
    return args[0][2][0] === "nil"
        ? [settled[0], outcomes]
        : drainCons(args[0][2], settled[0], outcomes);
};

const drainActive: TDrainActive = (...args) => {
    const settled: TSettled<(typeof args)[0][1][1]> =
        settle(args[0][1], args[0][3]);
    const outcomes: TOutcomeList<(typeof args)[0][1][1]> =
        append(args[1], settled[1]);
    return args[0][2][0] === "nil"
        ? [settled[0], outcomes]
        : drainCons(args[0][2], settled[0], outcomes);
};

const drain: TDrain = (...args) => args[0][0] === "idle"
    ? [args[0], args[1]]
    : drainActive(args[0], args[1]);

const trace: TTraceOf = (...args) => args[0][0] === "idle"
    ? args[0][2]
    : args[0][3];

const initial: TInitial = ["idle", ["start"], ["nil"]];

export { initial, enqueue, drain, trace };
