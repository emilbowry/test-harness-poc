// Generated native calls. Only inputs cross into the target process.
import {field, run} from "./runner.mjs";

function test_0_admitContributions(input, call_admitContributions) {
    return call_admitContributions(input);
}

function test_1_settle(input, call_settle) {
    return call_settle(input);
}

await run(new Map([
    ["admitContributions", test_0_admitContributions],
    ["settle", test_1_settle],
]));
