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

export { sequence };
