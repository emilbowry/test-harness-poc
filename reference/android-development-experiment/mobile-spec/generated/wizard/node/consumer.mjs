// Generated native calls. Only inputs cross into the target process.
import {field, run} from "./runner.mjs";

function test_0_history(input, call_history) {
    return call_history(input);
}

function test_1_historyOrder(input, call_historyOrder) {
    return call_historyOrder(input);
}

function test_2_wizard(input, call_wizard) {
    return call_wizard(input);
}

await run(new Map([
    ["history", test_0_history],
    ["historyOrder", test_1_historyOrder],
    ["wizard", test_2_wizard],
]));
