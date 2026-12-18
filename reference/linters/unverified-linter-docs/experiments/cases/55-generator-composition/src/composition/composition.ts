import { enqueueIdle, settle } from "../child/generator.ts";
import type { TImmediateState, TSettled as TChildSettled } from "../child/generator.types.ts";
import type {
    TEvents, TReply, TAppend, TCreate, TFinish, TCompleted,
    TDelegateRequest, TConsumeRequest, TCloseRequest, TStartRequest,
    TConsumerNext, TConsumerRequest, TAfterRequest, TRequestWrapper,
    TInvokeChild, TDelegateResume, TConsumeResume, TCloseResume, TResume, TView,
} from "./composition.types.ts";

const append: TAppend = (...args) => args[0][0] === "nil"
    ? ["cons", args[1], ["nil"]]
    : ["cons", args[0][1], append(args[0][2], args[1])];

const create: TCreate = (...args) => [
    "start", args[0], args[1], args[2], args[3], ["nil"],
];

const finish: TFinish = (...args) => ["settled", ["done", args[0], args[1]], args[2]];

const completed: TCompleted = (...args) => args[2][1] === "throw"
    ? finish(args[0], args[1], [args[2][0], "rejected", args[2][2]])
    : finish(args[0], args[1], [
        args[2][0], "fulfilled", args[2][1] === "return" ? args[2][2] : "undefined", true,
    ]);

const delegateRequest: TDelegateRequest = (...args) => {
    const events: TEvents = append(args[3], ["protocol", args[1][1], args[1][2], "one"]);
    return [
        "child", args[0], args[1], "one", args[2],
        args[1][1] === "return"
            ? ["delegate-return", args[2], events]
            : ["delegate-next", args[2], events],
    ];
};

const consumeRequest: TConsumeRequest = (...args) => {
    const events: TEvents = append(args[4], ["protocol", "next", "undefined", "zero"]);
    return [
        "child", args[0], [args[1], "next", "undefined"], "zero", args[3],
        ["consume-next", args[2], args[3], events],
    ];
};

const closeRequest: TCloseRequest = (...args) => {
    const events: TEvents = append(args[4], ["protocol", "return", "undefined", "zero"]);
    return [
        "child", args[0], [args[1], "return", "undefined"], "zero", args[3],
        ["close", args[2], events],
    ];
};

const startRequest: TStartRequest = (...args) => {
    if (args[1][1] !== "next") return completed(args[0][4], args[0][5], args[1]);
    const events: TEvents = append(args[0][5], ["wrapper-start", args[0][1]]);
    return args[0][1] === "delegate"
        ? delegateRequest(args[0][4], [args[1][0], "next", "undefined"], args[0][3], events)
        : consumeRequest(args[0][4], args[1][0], args[0][2], args[0][3], events);
};

const consumerNext: TConsumerNext = (...args) => {
    const resumed: TEvents = append(args[0][4], ["consumer-resume", args[2]]);
    if (args[0][1] === "continue") return consumeRequest(args[0][3], args[1], args[0][1], args[0][2], resumed);
    const events: TEvents = append(resumed, ["body-action", args[0][1]]);
    if (args[0][1] === "break") return closeRequest(args[0][3], args[1], ["break"], args[0][2], events);
    return args[0][1] === "body-return"
        ? closeRequest(args[0][3], args[1], ["return", "stop-a"], args[0][2], events)
        : closeRequest(args[0][3], args[1], ["throw", "boom-a"], args[0][2], events);
};

const consumerRequest: TConsumerRequest = (...args) => {
    if (args[1][1] === "next") return consumerNext(args[0], args[1][0], args[1][2]);
    return args[1][1] === "return"
        ? closeRequest(args[0][3], args[1][0], ["return", args[1][2]], args[0][2], args[0][4])
        : closeRequest(args[0][3], args[1][0], ["throw", args[1][2]], args[0][2], args[0][4]);
};

const afterRequest: TAfterRequest = (...args) => args[1][1] === "next"
    ? finish(args[0][1], append(args[0][2], ["wrapper-end"]), [args[1][0], "fulfilled", "wrapper-return", true])
    : completed(args[0][1], args[0][2], args[1]);

const request: TRequestWrapper = (...args) => {
    if (args[0][0] === "start") return startRequest(args[0], args[1]);
    if (args[0][0] === "delegating") return delegateRequest(args[0][2], args[1], args[0][1], args[0][3]);
    if (args[0][0] === "consuming") return consumerRequest(args[0], args[1]);
    return args[0][0] === "after"
        ? afterRequest(args[0], args[1])
        : completed(args[0][1], args[0][2], args[1]);
};

const invokeChild: TInvokeChild = (...args) => {
    if (args[0][4] === "reject-return") {
        if (args[0][2][1] === "return") return [args[0][1], [args[0][2][0], "rejected", "close-failure"]];
        const active: TImmediateState = enqueueIdle(args[0][1], args[0][2]);
        const settled: TChildSettled = settle(active[1], active[3]);
        return settled;
    }
    const active: TImmediateState = enqueueIdle(args[0][1], args[0][2]);
    const settled: TChildSettled = settle(active[1], active[3]);
    return settled;
};

const delegateResume: TDelegateResume = (...args) => {
    const reply: TReply = args[1];
    if (reply[1][1] === "rejected") return finish(reply[0], args[0][2], reply[1]);
    if (reply[1][3] === false) return ["settled", ["delegating", args[0][1], reply[0], args[0][2]], reply[1]];
    if (args[0][0] === "delegate-return") return finish(reply[0], args[0][2], reply[1]);
    const events: TEvents = append(args[0][2], ["after-delegate", reply[1][2]]);
    return ["settled", ["after", reply[0], events], [reply[1][0], "fulfilled", "after", false]];
};

const consumeResume: TConsumeResume = (...args) => {
    const reply: TReply = args[1];
    if (reply[1][1] === "rejected") return finish(reply[0], args[0][3], reply[1]);
    if (reply[1][3] === true) {
        const events: TEvents = append(args[0][3], ["after-consume"]);
        return ["settled", ["after", reply[0], events], [reply[1][0], "fulfilled", "after", false]];
    }
    const events: TEvents = append(args[0][3], ["consumer-yield", reply[1][2]]);
    return ["settled", ["consuming", args[0][1], args[0][2], reply[0], events], reply[1]];
};

const closeResume: TCloseResume = (...args) => {
    const reply: TReply = args[1];
    if (args[0][1][0] === "throw") return finish(reply[0], args[0][2], [reply[1][0], "rejected", args[0][1][1]]);
    if (reply[1][1] === "rejected") return finish(reply[0], args[0][2], reply[1]);
    if (args[0][1][0] === "return") return finish(reply[0], args[0][2], [reply[1][0], "fulfilled", args[0][1][1], true]);
    const events: TEvents = append(args[0][2], ["after-consume"]);
    return ["settled", ["after", reply[0], events], [reply[1][0], "fulfilled", "after", false]];
};

const resume: TResume = (...args) => {
    if (args[0][0] === "close") return closeResume(args[0], args[1]);
    return args[0][0] === "consume-next"
        ? consumeResume(args[0], args[1])
        : delegateResume(args[0], args[1]);
};

const view: TView = (...args) => {
    if (args[0][0] === "start") return [args[0][4], args[0][5]];
    if (args[0][0] === "delegating") return [args[0][2], args[0][3]];
    return args[0][0] === "consuming"
        ? [args[0][3], args[0][4]]
        : [args[0][1], args[0][2]];
};

export { create, request, invokeChild, resume, view };
