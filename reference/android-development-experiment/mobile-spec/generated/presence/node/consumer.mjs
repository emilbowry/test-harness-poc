// Generated native calls. Only inputs cross into the target process.
import {field, run} from "./runner.mjs";

function test_0_describe(input, call_describe) {
    return call_describe(input);
}

function test_1_negate(input, call_negate) {
    return call_negate(input);
}

await run(new Map([
    ["describe", test_0_describe],
    ["negate", test_1_negate],
]));
