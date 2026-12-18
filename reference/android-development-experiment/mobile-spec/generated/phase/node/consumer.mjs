// Generated native calls. Only inputs cross into the target process.
import {field, run} from "./runner.mjs";

function test_0_phase(input, call_phase) {
    return call_phase(input);
}

await run(new Map([
    ["phase", test_0_phase],
]));
