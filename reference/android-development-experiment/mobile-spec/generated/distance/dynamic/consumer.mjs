// Generated native calls. Only inputs cross into the target process.
import {field, run} from "./runner.mjs";

function test_0_distance(input, call_measure) {
    return call_measure(field(input, "start"), field(input, "end"));
}

await run(new Map([
    ["distance", test_0_distance],
]));
