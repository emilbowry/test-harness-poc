// Generated native calls. Only inputs cross into the target process.
import {field, run} from "./runner.mjs";

function test_0_itemAvailability(input, call_itemAvailability) {
    return call_itemAvailability(input);
}

function test_1_phaseCutoff(input, call_phaseCutoff) {
    return call_phaseCutoff(input);
}

function test_2_responseTime(input, call_responseTime) {
    return call_responseTime(input);
}

await run(new Map([
    ["itemAvailability", test_0_itemAvailability],
    ["phaseCutoff", test_1_phaseCutoff],
    ["responseTime", test_2_responseTime],
]));
