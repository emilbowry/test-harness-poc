import type { TMachine, TStore, TGet, TPut, TWithStore, TWithJobs, TWithAll, TAppendJob, TAppendEvent, TAppendReaction, TEnqueue, TEmit, TQueueReactions, TSettle, TSubscribe, TAdopt, TGate, TTransfer, TFinally, TAllReply, TReact, TReleaseAt, TPulse, TStep, TSeed, TStart } from "./scheduling.types.ts";

const get: TGet = (...args) =>
    args[1] === "prior" ? args[0][0] :
    args[1] === "response" ? args[0][1] :
    args[1] === "cleanup" ? args[0][2] :
    args[1] === "bridge" ? args[0][3] :
    args[1] === "transferred" ? args[0][4] :
    args[1] === "retained" ? args[0][5] :
    args[1] === "all" ? args[0][6] :
    args[1] === "gated" ? args[0][7] :
    args[1] === "complete" ? args[0][8] :
    args[1] === "outer" ? args[0][9] :
    args[1] === "selected" ? args[0][10] :
    args[1] === "incremented" ? args[0][11] : args[0][12];

const put: TPut = (...args) => [
    args[1] === "prior" ? args[2] : args[0][0],
    args[1] === "response" ? args[2] : args[0][1],
    args[1] === "cleanup" ? args[2] : args[0][2],
    args[1] === "bridge" ? args[2] : args[0][3],
    args[1] === "transferred" ? args[2] : args[0][4],
    args[1] === "retained" ? args[2] : args[0][5],
    args[1] === "all" ? args[2] : args[0][6],
    args[1] === "gated" ? args[2] : args[0][7],
    args[1] === "complete" ? args[2] : args[0][8],
    args[1] === "outer" ? args[2] : args[0][9],
    args[1] === "selected" ? args[2] : args[0][10],
    args[1] === "incremented" ? args[2] : args[0][11],
    args[1] === "sink" ? args[2] : args[0][12],
];
const withStore: TWithStore = (...args) => ({ store: args[1], jobs: args[0].jobs, events: args[0].events, all: args[0].all, config: args[0].config });
const withJobs: TWithJobs = (...args) => ({ store: args[0].store, jobs: args[1], events: args[0].events, all: args[0].all, config: args[0].config });
const withAll: TWithAll = (...args) => ({ store: args[0].store, jobs: args[0].jobs, events: args[0].events, all: args[1], config: args[0].config });
const appendJob: TAppendJob = (...args) => args[0][0] === "nil" ? ["cons", args[1], ["nil"]] : ["cons", args[0][1], appendJob(args[0][2], args[1])];
const appendEvent: TAppendEvent = (...args) => args[0][0] === "nil" ? ["cons", args[1], ["nil"]] : ["cons", args[0][1], appendEvent(args[0][2], args[1])];
const appendReaction: TAppendReaction = (...args) => args[0][0] === "nil" ? ["cons", args[1], ["nil"]] : ["cons", args[0][1], appendReaction(args[0][2], args[1])];
const enqueue: TEnqueue = (...args) => withJobs(args[0], appendJob(args[0].jobs, args[1]));
const emit: TEmit = (...args) => ({ store: args[0].store, jobs: args[0].jobs, events: appendEvent(args[0].events, args[1]), all: args[0].all, config: args[0].config });
const queueReactions: TQueueReactions = (...args) => args[0][0] === "nil" ? args[1] : queueReactions(args[0][2], enqueue(args[1], ["reaction", args[0][1], args[2]]), args[2]);
const settle: TSettle = (...args) => {
    const current = get(args[0].store, args[1]);
    return current[0][0] === "pending" ? queueReactions(current[1], withStore(args[0], put(args[0].store, args[1], [["settled", args[2]], ["nil"]])), args[2]) : args[0];
};
const subscribe: TSubscribe = (...args) => {
    const current = get(args[0].store, args[1]);
    return current[0][0] === "pending" ? withStore(args[0], put(args[0].store, args[1], [current[0], appendReaction(current[1], args[2])])) : enqueue(args[0], ["reaction", args[2], current[0][1]]);
};
const adopt: TAdopt = (...args) => enqueue(args[0], ["adopt", args[1], args[2]]);

const gate: TGate = (...args) => {
    const entered = emit(args[0], ["event", "gate:create"]);
    if (args[0].config[0] === "direct-gate") return subscribe(entered, args[1], [["gate-select"], "gated"]);
    const retained = settle(entered, "retained", ["fulfilled", "count"]);
    const first = subscribe(retained, args[1], [["all-response"], "all"]);
    const second = subscribe(first, "retained", [["all-retained"], "all"]);
    return subscribe(second, "all", [["gate-select"], "gated"]);
};
const transfer: TTransfer = (...args) => {
    const entered = emit(emit(emit(emit(args[0], ["event", "transfer"]), ["event", "report:start"]), ["event", "track:start"]), ["event", "download:start"]);
    if (args[0].config[3] === "throw") return settle(entered, args[1], ["rejected", "download-error"]);
    const transferred = subscribe(entered, "response", [["finally"], "transferred"]);
    const gated = gate(transferred, "transferred");
    const completed = subscribe(gated, "gated", [["complete"], "complete"]);
    return adopt(completed, args[1], "complete");
};
const finishFinally: TFinally = (...args) => {
    const stopped = emit(args[0], ["event", "stop"]);
    if (args[0].config[4] === "throw") return settle(stopped, args[1], ["rejected", "stop-error"]);
    const cleanup = settle(stopped, "cleanup", ["fulfilled", "unit"]);
    const restored = subscribe(cleanup, "cleanup", [["restore", args[2]], "bridge"]);
    return adopt(restored, args[1], "bridge");
};
const allReply: TAllReply = (...args) => {
    if (args[2][0] === "rejected") return settle(args[0], "all", args[2]);
    const marked = withAll(args[0], args[1] ? [true, args[0].all[1]] : [args[0].all[0], true]);
    return marked.all[0] ? marked.all[1] ? settle(marked, "all", ["fulfilled", "gate-tuple"]) : marked : marked;
};
const react: TReact = (...args) => {
    const callback = args[1][0];
    if (callback[0] === "finally") return finishFinally(args[0], args[1][1], args[2]);
    if (callback[0] === "all-response") return allReply(args[0], true, args[2]);
    if (callback[0] === "all-retained") return allReply(args[0], false, args[2]);
    if (callback[0] === "forward") return settle(args[0], args[1][1], args[2]);
    if (callback[0] === "observe") return args[2][0] === "fulfilled" ? emit(args[0], ["event", "output:fulfilled"]) : emit(args[0], ["rejected", args[2][1]]);
    if (args[2][0] === "rejected") return settle(args[0], args[1][1], args[2]);
    if (callback[0] === "restore") return settle(args[0], args[1][1], callback[1]);
    if (callback[0] === "transfer") return transfer(args[0], args[1][1]);
    if (callback[0] === "gate-select") return settle(emit(args[0], ["event", "gate:select"]), args[1][1], ["fulfilled", "count"]);
    if (callback[0] === "complete") {
        const requested = emit(emit(args[0], ["event", "complete"]), ["event", "report:complete"]);
        return settle(requested, args[1][1], args[0].config[5] === "throw" ? ["rejected", "complete-error"] : ["fulfilled", "complete"]);
    }
    if (callback[0] === "count-select") return settle(emit(args[0], ["event", "count:select"]), args[1][1], ["fulfilled", "count"]);
    return settle(emit(args[0], ["event", "count:increment"]), args[1][1], ["fulfilled", "incremented"]);
};
const releaseAt: TReleaseAt = (...args) => args[1][0] === "at" ? args[1][1] === args[3] ? enqueue(args[0], ["release", args[2], args[1][2]]) : args[0] : args[0];
const pulse: TPulse = (...args) => {
    if (args[1][0] === "nil") return args[0];
    const observed = emit(args[0], ["pulse", args[1][1]]);
    const prior = releaseAt(observed, args[0].config[1], "prior", args[1][1]);
    const response = releaseAt(prior, args[0].config[2], "response", args[1][1]);
    return args[1][2][0] === "nil" ? response : enqueue(response, ["pulse", args[1][2]]);
};
const step: TStep = (...args) => {
    if (args[0].jobs[0] === "nil") return args[0];
    const job = args[0].jobs[1];
    const ready = withJobs(args[0], args[0].jobs[2]);
    if (job[0] === "reaction") return react(ready, job[1], job[2]);
    if (job[0] === "adopt") return subscribe(ready, job[2], [["forward"], job[1]]);
    if (job[0] === "pulse") return pulse(ready, job[1]);
    return settle(emit(ready, ["event", job[1] === "prior" ? "host:prior" : "host:response"]), job[1], job[2]);
};
const seed: TSeed = (...args) => args[2][0] === "settled" ? settle(args[0], args[1], args[2][1]) : args[0];
const start: TStart = (...args) => {
    const store: TStore = [
        [["pending"], ["nil"]], [["pending"], ["nil"]], [["pending"], ["nil"]],
        [["pending"], ["nil"]], [["pending"], ["nil"]], [["pending"], ["nil"]],
        [["pending"], ["nil"]], [["pending"], ["nil"]], [["pending"], ["nil"]],
        [["pending"], ["nil"]], [["pending"], ["nil"]], [["pending"], ["nil"]],
        [["pending"], ["nil"]],
    ];
    const empty: TMachine = { store: store, jobs: ["nil"], events: ["nil"], all: [false, false], config: args[0] };
    const seeded = seed(seed(empty, "prior", args[0][1]), "response", args[0][2]);
    if (args[0][0] === "chain") {
        const transferred = subscribe(seeded, "prior", [["transfer"], "outer"]);
        const selected = subscribe(transferred, "outer", [["count-select"], "selected"]);
        const incremented = subscribe(selected, "selected", [["increment"], "incremented"]);
        const observed = subscribe(incremented, "incremented", [["observe"], "sink"]);
        return enqueue(emit(observed, ["event", "constructed"]), ["pulse", args[0][6]]);
    }
    const gated = gate(seeded, "response");
    const observed = subscribe(gated, "gated", [["observe"], "sink"]);
    return enqueue(emit(observed, ["event", "constructed"]), ["pulse", args[0][6]]);
};
export { start, step };
