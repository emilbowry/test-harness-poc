// Generated native calls. Only inputs cross into the target process.
import {field, run} from "./runner.mjs";

function test_0_configurationIdentity(input, call_configurationIdentityCheck) {
    return call_configurationIdentityCheck(input);
}

function test_1_evaluateProjection(input, call_evaluateProjection) {
    return call_evaluateProjection(input);
}

function test_2_scopeAndFlatten(input, call_scopeAndFlatten) {
    return call_scopeAndFlatten(input);
}

function test_3_validateContainment(input, call_validateContainment) {
    return call_validateContainment(input);
}

await run(new Map([
    ["configurationIdentity", test_0_configurationIdentity],
    ["evaluateProjection", test_1_evaluateProjection],
    ["scopeAndFlatten", test_2_scopeAndFlatten],
    ["validateContainment", test_3_validateContainment],
]));
