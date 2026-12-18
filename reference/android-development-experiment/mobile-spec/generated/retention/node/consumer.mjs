// Generated native calls. Only inputs cross into the target process.
import {field, run} from "./runner.mjs";

function test_0_receiveClosure(input, call_receiveClosure) {
    return call_receiveClosure(input);
}

function test_1_retainedCredit(input, call_retainedCredit) {
    return call_retainedCredit(input);
}

function test_2_retention(input, call_retention) {
    return call_retention(input);
}

function test_3_stageFacts(input, call_stageFacts) {
    return call_stageFacts(input);
}

await run(new Map([
    ["receiveClosure", test_0_receiveClosure],
    ["retainedCredit", test_1_retainedCredit],
    ["retention", test_2_retention],
    ["stageFacts", test_3_stageFacts],
]));
