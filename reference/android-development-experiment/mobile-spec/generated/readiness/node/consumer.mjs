// Generated native calls. Only inputs cross into the target process.
import {field, run} from "./runner.mjs";

function test_0_commitGroup(input, call_commitGroup) {
    return call_commitGroup(input);
}

function test_1_membershipChange(input, call_membershipChange) {
    return call_membershipChange(input);
}

function test_2_reviewVisit(input, call_reviewVisit) {
    return call_reviewVisit(input);
}

function test_3_successorEvidence(input, call_successorEvidence) {
    return call_successorEvidence(input);
}

await run(new Map([
    ["commitGroup", test_0_commitGroup],
    ["membershipChange", test_1_membershipChange],
    ["reviewVisit", test_2_reviewVisit],
    ["successorEvidence", test_3_successorEvidence],
]));
