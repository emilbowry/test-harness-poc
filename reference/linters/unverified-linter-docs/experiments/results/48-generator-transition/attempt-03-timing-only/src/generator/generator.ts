import type {
    TList, TRequest, TCompletion, TFrame, TTrace, TState,
    TResumed, TOutcome, TDrain,
} from "./generator.types.ts";

const append = <T>(values: TList<T>, value: T): TList<T> =>
    values[0] === "nil"
        ? ["cons", value, ["nil"]]
        : ["cons", values[1], append(values[2], value)];

const completed = (
    request: TRequest,
    trace: TList<TTrace>,
): TResumed => request[1] === "throw"
    ? [["done"], ["pending", [request[0], "rejected", request[2]]], trace]
    : [
        ["done"],
        ["pending", [request[0], "fulfilled", request[1] === "return" ? request[2] : "undefined", true]],
        trace,
    ];

const enterFinally = (
    request: TRequest,
    completion: TCompletion,
    trace: TList<TTrace>,
): TResumed => [
    ["finally", completion],
    ["pending", [request[0], "fulfilled", "cleanup", false]],
    append(append(trace, ["finally-enter"]), ["yield", "cleanup"]),
];

const leaveFinally = (
    request: TRequest,
    completion: TCompletion,
    trace: TList<TTrace>,
): TResumed => request[1] !== "next"
    ? completed(request, trace)
    : [
        ["done"],
        ["pending", completion[0] === "return"
            ? [request[0], "fulfilled", completion[1], true]
            : [request[0], "rejected", completion[1]]],
        append(trace, ["finally-exit"]),
    ];

const resume = (
    frame: TFrame,
    request: TRequest,
    trace: TList<TTrace>,
): TResumed => {
    if (frame[0] === "done") return completed(request, trace);
    if (frame[0] === "start") return request[1] === "next"
        ? [
            ["first"], ["pending", [request[0], "fulfilled", "first", false]],
            append(append(trace, ["start"]), ["yield", "first"]),
        ]
        : completed(request, trace);
    if (frame[0] === "finally") return leaveFinally(request, frame[1], trace);
    if (request[1] === "return") return [
        frame, ["await-finally", request, ["return", request[2]]], trace,
    ];
    if (request[1] === "throw") return enterFinally(request, ["throw", request[2]], trace);
    return frame[0] === "first"
        ? [
            ["second"], ["pending", [request[0], "fulfilled", "second", false]],
            append(append(trace, ["resume", request[2]]), ["yield", "second"]),
        ]
        : [
            frame, ["await-finally", request, ["return", "body-return"]],
            append(trace, ["body-end"]),
        ];
};

const create = (): TState => [["start"], ["idle"], ["nil"], ["nil"]];

const enqueue = (state: TState, request: TRequest): TState => {
    if (state[1][0] !== "idle") return [
        state[0], state[1], append(state[2], request), state[3],
    ];
    const next: TResumed = resume(state[0], request, state[3]);
    return [next[0], next[1], state[2], next[2]];
};

const drain = (state: TState, outcomes: TList<TOutcome>): TDrain => {
    if (state[1][0] === "idle") return [state, outcomes];
    if (state[1][0] === "await-finally") {
        const entered: TResumed = enterFinally(state[1][1], state[1][2], state[3]);
        const continued: TState = [entered[0], entered[1], state[2], entered[2]];
        return drain(continued, outcomes);
    }
    const collected: TList<TOutcome> = append(outcomes, state[1][1]);
    const idle: TState = [state[0], ["idle"], ["nil"], state[3]];
    if (state[2][0] === "nil") return [idle, collected];
    const resumed: TState = enqueue(idle, state[2][1]);
    const queued: TState = [resumed[0], resumed[1], state[2][2], resumed[3]];
    return drain(queued, collected);
};

export { create, enqueue, drain };
