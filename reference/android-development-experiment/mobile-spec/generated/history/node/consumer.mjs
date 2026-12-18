// Generated native calls. Only inputs cross into the target process.
import {field, run} from "./runner.mjs";

function test_0_compareCreatedAt(input, call_compareCreatedAt) {
    return call_compareCreatedAt(field(input, "left"), field(input, "right"));
}

function test_1_compareDatumPresentationOrder(input, call_compareDatumPresentationOrder) {
    return call_compareDatumPresentationOrder(field(input, "left"), field(input, "right"));
}

function test_2_heldTotals(input, call_heldTotals) {
    return call_heldTotals(input);
}

function test_3_phaseIndex(input, call_phaseIndex) {
    return call_phaseIndex(input);
}

function test_4_settledAt(input, call_settledAt) {
    return call_settledAt(input);
}

await run(new Map([
    ["compareCreatedAt", test_0_compareCreatedAt],
    ["compareDatumPresentationOrder", test_1_compareDatumPresentationOrder],
    ["heldTotals", test_2_heldTotals],
    ["phaseIndex", test_3_phaseIndex],
    ["settledAt", test_4_settledAt],
]));
