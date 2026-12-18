import type {
    TRequestId, TFinallyNextArgs, TEnqueueActiveArgs, TDrainConsArgs,
    TDrainActiveArgs,
    TSettleFirst, TSettleSecond, TSettleFinally,
    TTraceList, TOutcomeList, TRequestList, TCompletion, TImmediateState,
    TTerminalOutcome,
    TInitial, TSettled, TAppend, TRequestStage, TCompletedSuccess,
    TBeginNext, TFinallyYield, TBodyNext, TBodyAbrupt, TBodyRequest,
    TFinallyNext, TFinallyRequest, TResumable, TAfterStart, TEnqueueIdle,
    TEnqueueActive, TEnqueue, TSettleAwait, TSettleEnd,
    TSettleAfterSecond, TSettleAfterFirst, TSettle, TDrainCons,
    TDrainActive, TDrain, TTraceOf,
} from "./generator.types.ts";

const append: TAppend = (...args) => args[0][0] === "nil"
    ? ["cons", args[1], ["nil"]]
    : ["cons", args[0][1], append(args[0][2], args[1])];

const completedSuccess: TCompletedSuccess = (...args) => [
    "active",
    [
        "terminal",
        [
            args[0][0], "fulfilled",
            args[0][1] === "return" ? args[0][2] : "undefined", true,
        ],
    ],
    ["nil"], args[1],
];

const completed: TRequestStage = (...args) => args[0][1] === "throw"
    ? [
        "active", ["terminal", [args[0][0], "rejected", args[0][2]]],
        ["nil"], args[1],
    ]
    : completedSuccess(args[0], args[1]);

const beginNext: TBeginNext = (...args) => {
    const started: TTraceList = append(args[1], ["start"]);
    const yielded: TTraceList = append(started, ["yield", "first"]);
    return ["active", ["yield-first", args[0][0]], ["nil"], yielded];
};

const startRequest: TRequestStage = (...args) => args[0][1] === "next"
    ? beginNext(args[0], args[1])
    : completed(args[0], args[1]);

const finallyYield: TFinallyYield = (...args) => {
    const entered: TTraceList = append(args[2], ["finally-enter"]);
    return [
        "active", ["yield-finally", args[0], args[1]], ["nil"], entered,
    ];
};

const resumeFirst: TBeginNext = (...args) => {
    const resumed: TTraceList = append(args[1], ["resume", args[0][2]]);
    const yielded: TTraceList = append(resumed, ["yield", "second"]);
    return ["active", ["yield-second", args[0][0]], ["nil"], yielded];
};

const resumeSecond: TBeginNext = (...args) => {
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

const finallyNext: TFinallyNext = <I extends TRequestId>(...args:
    TFinallyNextArgs<I>) => {
    const exited: TTraceList = append(args[2], ["finally-exit"]);
    const outcome: TTerminalOutcome<I> = args[0][0] === "return"
        ? [args[1][0], "fulfilled", args[0][1], true]
        : [args[1][0], "rejected", args[0][1]];
    return ["active", ["terminal", outcome], ["nil"], exited];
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

const enqueueActive: TEnqueueActive = <I extends TRequestId>(...args:
    TEnqueueActiveArgs<I>) => {
    const queue: TRequestList<I> = append(args[0][2], args[1]);
    return ["active", args[0][1], queue, args[0][3]];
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

const settleEnd: TSettleEnd = (...args) => args[0][0] === "terminal"
    ? [["idle", ["done"], args[1]], args[0][1]]
    : settleAwait(args[0], args[1]);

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

const drainCons: TDrainCons = <I extends TRequestId>(...args:
    TDrainConsArgs<I>) => {
    const active: TImmediateState<I> = enqueueIdle(args[1], args[0][1]);
    const settled: TSettled<I> = settle(active[1], active[3]);
    const outcomes: TOutcomeList<I> = append(args[2], settled[1]);
    return args[0][2][0] === "nil"
        ? [settled[0], outcomes]
        : drainCons(args[0][2], settled[0], outcomes);
};

const drainActive: TDrainActive = <I extends TRequestId>(...args:
    TDrainActiveArgs<I>) => {
    const settled: TSettled<I> = settle(args[0][1], args[0][3]);
    const outcomes: TOutcomeList<I> = append(args[1], settled[1]);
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
