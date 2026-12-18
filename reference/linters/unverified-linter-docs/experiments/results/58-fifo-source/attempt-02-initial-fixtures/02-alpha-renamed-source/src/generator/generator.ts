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

const extendQueue: TAppend = (...operands) => operands[0][0] === "nil"
    ? ["cons", operands[1], ["nil"]]
    : ["cons", operands[0][1], extendQueue(operands[0][2], operands[1])];

const completedSuccess: TCompletedSuccess = (...operands) => [
    "active",
    [
        "terminal-success", operands[0][0],
        operands[0][1] === "return" ? operands[0][2] : "undefined",
    ],
    ["nil"], operands[1],
];

const completed: TCompleted = (...operands) => operands[0][1] === "throw"
    ? [
        "active", ["terminal-failure", operands[0][0], operands[0][2]],
        ["nil"], operands[1],
    ]
    : completedSuccess(operands[0], operands[1]);

const beginNext: TBeginNext = (...operands) => {
    const started: TTraceList = extendQueue(operands[1], ["start"]);
    const yielded: TTraceList = extendQueue(started, ["yield", "first"]);
    return ["active", ["yield-first", operands[0][0]], ["nil"], yielded];
};

const startRequest: TStartRequest = (...operands) => operands[0][1] === "next"
    ? beginNext(operands[0], operands[1])
    : completed(operands[0], operands[1]);

const finallyYield: TFinallyYield = (...operands) => {
    const entered: TTraceList = extendQueue(operands[2], ["finally-enter"]);
    return [
        "active", ["yield-finally", operands[0], operands[1]], ["nil"], entered,
    ];
};

const resumeFirst: TResumeFirst = (...operands) => {
    const resumed: TTraceList = extendQueue(operands[1], ["resume", operands[0][2]]);
    const yielded: TTraceList = extendQueue(resumed, ["yield", "second"]);
    return ["active", ["yield-second", operands[0][0]], ["nil"], yielded];
};

const resumeSecond: TResumeSecond = (...operands) => {
    const ended: TTraceList = extendQueue(operands[1], ["body-end"]);
    return [
        "active", ["await-finally", operands[0][0], "body-return"],
        ["nil"], ended,
    ];
};

const bodyNext: TBodyNext = (...operands) => operands[0][0] === "first"
    ? resumeFirst(operands[1], operands[2])
    : resumeSecond(operands[1], operands[2]);

const bodyAbrupt: TBodyAbrupt = (...operands) => operands[0][1] === "return"
    ? [
        "active", ["await-finally", operands[0][0], operands[0][2]],
        ["nil"], operands[1],
    ]
    : finallyYield(operands[0][0], ["throw", operands[0][2]], operands[1]);

const bodyRequest: TBodyRequest = (...operands) => operands[1][1] === "next"
    ? bodyNext(operands[0], operands[1], operands[2])
    : bodyAbrupt(operands[1], operands[2]);

const finallyNext: TFinallyNext = (...operands) => {
    const exited: TTraceList = extendQueue(operands[2], ["finally-exit"]);
    const phase: TTerminal<(typeof operands)[1][0]> = operands[0][0] === "return"
        ? ["terminal-success", operands[1][0], operands[0][1]]
        : ["terminal-failure", operands[1][0], operands[0][1]];
    return ["active", phase, ["nil"], exited];
};

const finallyRequest: TFinallyRequest = (...operands) =>
    operands[1][1] === "next"
        ? finallyNext(operands[0], operands[1], operands[2])
        : completed(operands[1], operands[2]);

const resumable: TResumable = (...operands) => operands[0][0] === "finally"
    ? finallyRequest(operands[0][1], operands[1], operands[2])
    : bodyRequest(operands[0], operands[1], operands[2]);

const afterStart: TAfterStart = (...operands) => operands[0][0] === "done"
    ? completed(operands[1], operands[2])
    : resumable(operands[0], operands[1], operands[2]);

const enqueueIdle: TEnqueueIdle = (...operands) => operands[0][1][0] === "start"
    ? startRequest(operands[1], operands[0][2])
    : afterStart(operands[0][1], operands[1], operands[0][2]);

const enqueueActive: TEnqueueActive = (...operands) => {
    const pendingRequests: TRequestList<(typeof operands)[1][0]> =
        extendQueue(operands[0][2], operands[1]);
    return ["active", operands[0][1], pendingRequests, operands[0][3]];
};

const enqueue: TEnqueue = (...operands) => operands[0][0] === "idle"
    ? enqueueIdle(operands[0], operands[1])
    : enqueueActive(operands[0], operands[1]);

const settleAwait: TSettleAwait = (...operands) => {
    const entered: TTraceList = extendQueue(operands[1], ["finally-enter"]);
    const completion: TCompletion = ["return", operands[0][2]];
    return [
        ["idle", ["finally", completion], entered],
        [operands[0][1], "fulfilled", "cleanup", false],
    ];
};

const settleTerminal: TSettleTerminal = (...operands) =>
    operands[0][0] === "terminal-success"
        ? [
            ["idle", ["done"], operands[1]],
            [operands[0][1], "fulfilled", operands[0][2], true],
        ]
        : [
            ["idle", ["done"], operands[1]],
            [operands[0][1], "rejected", operands[0][2]],
        ];

const settleEnd: TSettleEnd = (...operands) => operands[0][0] === "await-finally"
    ? settleAwait(operands[0], operands[1])
    : settleTerminal(operands[0], operands[1]);

const settleFinally: TSettleFinally = (...operands) => [
    ["idle", ["finally", operands[0][2]], operands[1]],
    [operands[0][1], "fulfilled", "cleanup", false],
];

const settleAfterSecond: TSettleAfterSecond = (...operands) =>
    operands[0][0] === "yield-finally"
        ? settleFinally(operands[0], operands[1])
        : settleEnd(operands[0], operands[1]);

const settleSecond: TSettleSecond = (...operands) => [
    ["idle", ["second"], operands[1]],
    [operands[0][1], "fulfilled", "second", false],
];

const settleAfterFirst: TSettleAfterFirst = (...operands) =>
    operands[0][0] === "yield-second"
        ? settleSecond(operands[0], operands[1])
        : settleAfterSecond(operands[0], operands[1]);

const settleFirst: TSettleFirst = (...operands) => [
    ["idle", ["first"], operands[1]],
    [operands[0][1], "fulfilled", "first", false],
];

const settle: TSettle = (...operands) => operands[0][0] === "yield-first"
    ? settleFirst(operands[0], operands[1])
    : settleAfterFirst(operands[0], operands[1]);

const drainCons: TDrainCons = (...operands) => {
    const active: TImmediateState<(typeof operands)[0][1][0]> =
        enqueueIdle(operands[1], operands[0][1]);
    const settled: TSettled<(typeof operands)[0][1][0]> =
        settle(active[1], active[3]);
    const outcomes: TOutcomeList<(typeof operands)[0][1][0]> =
        extendQueue(operands[2], settled[1]);
    return operands[0][2][0] === "nil"
        ? [settled[0], outcomes]
        : drainCons(operands[0][2], settled[0], outcomes);
};

const drainActive: TDrainActive = (...operands) => {
    const settled: TSettled<(typeof operands)[0][1][1]> =
        settle(operands[0][1], operands[0][3]);
    const outcomes: TOutcomeList<(typeof operands)[0][1][1]> =
        extendQueue(operands[1], settled[1]);
    return operands[0][2][0] === "nil"
        ? [settled[0], outcomes]
        : drainCons(operands[0][2], settled[0], outcomes);
};

const drain: TDrain = (...operands) => operands[0][0] === "idle"
    ? [operands[0], operands[1]]
    : drainActive(operands[0], operands[1]);

const trace: TTraceOf = (...operands) => operands[0][0] === "idle"
    ? operands[0][2]
    : operands[0][3];

const initial: TInitial = ["idle", ["start"], ["nil"]];

export { initial, enqueue, drain, trace };
