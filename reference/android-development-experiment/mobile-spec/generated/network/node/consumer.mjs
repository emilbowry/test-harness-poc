// Generated native calls. Only inputs cross into the target process.
import {field, run} from "./runner.mjs";

function test_0_archiveDelivery(input, call_archiveDelivery) {
    return call_archiveDelivery(input);
}

function test_1_archiveLinks(input, call_archiveLinks) {
    return call_archiveLinks(input);
}

function test_2_currentAccount(input, call_currentAccount) {
    return call_currentAccount(input);
}

function test_3_emissionScheduling(input, call_emissionScheduling) {
    return call_emissionScheduling(input);
}

function test_4_gatewayClaims(input, call_gatewayClaims) {
    return call_gatewayClaims(input);
}

function test_5_gatewayPagination(input, call_gatewayPagination) {
    return call_gatewayPagination(input);
}

function test_6_leaseAccess(input, call_leaseAccess) {
    return call_leaseAccess(input);
}

function test_7_leaseIsolation(input, call_leaseIsolation) {
    return call_leaseIsolation(input);
}

function test_8_leaseResume(input, call_leaseResume) {
    return call_leaseResume(input);
}

function test_9_leaseScope(input, call_leaseScope) {
    return call_leaseScope(input);
}

function test_10_observationControl(input, call_observationControl) {
    return call_observationControl(input);
}

function test_11_observationFrames(input, call_observationFrames) {
    return call_observationFrames(input);
}

function test_12_publicationLifecycle(input, call_publicationLifecycle) {
    return call_publicationLifecycle(input);
}

function test_13_workHistory(input, call_workHistory) {
    return call_workHistory(input);
}

function test_14_workerCapacity(input, call_workerCapacity) {
    return call_workerCapacity(input);
}

await run(new Map([
    ["archiveDelivery", test_0_archiveDelivery],
    ["archiveLinks", test_1_archiveLinks],
    ["currentAccount", test_2_currentAccount],
    ["emissionScheduling", test_3_emissionScheduling],
    ["gatewayClaims", test_4_gatewayClaims],
    ["gatewayPagination", test_5_gatewayPagination],
    ["leaseAccess", test_6_leaseAccess],
    ["leaseIsolation", test_7_leaseIsolation],
    ["leaseResume", test_8_leaseResume],
    ["leaseScope", test_9_leaseScope],
    ["observationControl", test_10_observationControl],
    ["observationFrames", test_11_observationFrames],
    ["publicationLifecycle", test_12_publicationLifecycle],
    ["workHistory", test_13_workHistory],
    ["workerCapacity", test_14_workerCapacity],
]));
