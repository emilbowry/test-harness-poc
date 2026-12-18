// Generated native calls. Only inputs cross into the target process.
import {field, run} from "./runner.mjs";

function test_0_history(input, call_history) {
    return call_history(input);
}

function test_1_neighbour(input, call_neighbour) {
    return call_neighbour(input);
}

function test_2_surface(input, call_surface) {
    return call_surface(input);
}

await run(new Map([
    ["history", test_0_history],
    ["neighbour", test_1_neighbour],
    ["surface", test_2_surface],
]));
