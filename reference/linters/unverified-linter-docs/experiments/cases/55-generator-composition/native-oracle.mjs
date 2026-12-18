import { sequence } from "./native-child.mjs";

const show = value => value === undefined ? "undefined" : value;
const argument = value => value === "undefined" ? undefined : value;
const outcome = async (generator, request) => {
    try {
        const result = await generator[request[1]](argument(request[2]));
        return [request[0], "fulfilled", show(result.value), result.done];
    } catch (error) {
        return [request[0], "rejected", show(error)];
    }
};

async function* delegated(iterator, events) {
    events.push(["wrapper-start", "delegate"]);
    const returned = yield* iterator;
    events.push(["after-delegate", show(returned)]);
    yield "after";
    events.push(["wrapper-end"]);
    return "wrapper-return";
}

async function* consumed(iterator, policy, events) {
    events.push(["wrapper-start", "consume"]);
    for await (const value of iterator) {
        events.push(["consumer-yield", show(value)]);
        const received = yield value;
        events.push(["consumer-resume", show(received)]);
        if (policy !== "continue") events.push(["body-action", policy]);
        if (policy === "break") break;
        if (policy === "body-return") return "stop-a";
        if (policy === "body-throw") throw "boom-a";
    }
    events.push(["after-consume"]);
    yield "after";
    events.push(["wrapper-end"]);
    return "wrapper-return";
}

export const nativeScenario = async scenario => {
    const childTrace = [];
    const child = sequence(childTrace);
    const prelude = [];
    for (const request of scenario.prelude) {
        const result = await outcome(child, request);
        prelude.push({ outcome: result, childTrace: structuredClone(childTrace) });
    }
    const events = [];
    // The rejecting return adapter is a protocol-control fixture. Its failure
    // does not come from, and does not alter, the frozen case51 child body.
    const iterator = {
        [Symbol.asyncIterator]() { return this; },
        next(...args) {
            events.push(["protocol", "next", show(args[0]), args.length === 0 ? "zero" : "one"]);
            return child.next(...args);
        },
        return(...args) {
            events.push(["protocol", "return", show(args[0]), args.length === 0 ? "zero" : "one"]);
            return scenario.adapter === "reject-return" ? Promise.reject("close-failure") : child.return(...args);
        },
        throw(...args) {
            events.push(["protocol", "throw", show(args[0]), args.length === 0 ? "zero" : "one"]);
            return child.throw(...args);
        },
    };
    const wrapper = scenario.operator === "delegate"
        ? delegated(iterator, events) : consumed(iterator, scenario.policy, events);
    const created = { childTrace: structuredClone(childTrace), events: structuredClone(events) };
    const boundaries = [];
    for (const request of scenario.requests) {
        const result = await outcome(wrapper, request);
        boundaries.push({ outcome: result, childTrace: structuredClone(childTrace), events: structuredClone(events) });
    }
    const postChild = [];
    for (const request of scenario.postChild) {
        const result = await outcome(child, request);
        postChild.push({ outcome: result, childTrace: structuredClone(childTrace) });
    }
    return { prelude, created, boundaries, postChild };
};
