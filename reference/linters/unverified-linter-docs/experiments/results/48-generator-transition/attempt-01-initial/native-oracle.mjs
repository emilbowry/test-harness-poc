const show = value => value === undefined ? "undefined" : value;
const argument = value => value === "undefined" ? undefined : value;

async function* sequence(trace) {
    trace.push(["start"]);
    try {
        trace.push(["yield", "first"]);
        const received = yield "first";
        trace.push(["resume", show(received)]);
        trace.push(["yield", "second"]);
        yield "second";
        trace.push(["body-end"]);
        return "body-return";
    } finally {
        trace.push(["finally-enter"]);
        yield "cleanup";
        trace.push(["finally-exit"]);
    }
}

export const nativeScenario = async scenario => {
    const trace = [];
    const generator = sequence(trace);
    const created = [...trace];
    const batches = [];
    for (const requests of scenario.batches) {
        const pending = [];
        for (const request of requests) {
            const promise = generator[request[1]](argument(request[2]));
            pending.push(promise.then(
                value => [request[0], "fulfilled", show(value.value), value.done],
                error => [request[0], "rejected", show(error)],
            ));
        }
        const afterCalls = [...trace];
        const outcomes = await Promise.all(pending);
        batches.push({ afterCalls, afterDrain: [...trace], outcomes });
    }
    return { created, batches };
};
