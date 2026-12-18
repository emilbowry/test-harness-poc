// Generated native calls. Only inputs cross into the target process.
import {field, run} from "./runner.mjs";

function test_0_feedbackAttachments(input, call_observeAttachments) {
    return call_observeAttachments(input);
}

function test_1_feedbackBody(input, call_observeBody) {
    return call_observeBody(input);
}

function test_2_feedbackField(input, call_observeField) {
    return call_observeField(input);
}

function test_3_feedbackReport(input, call_observeReport) {
    return call_observeReport(input);
}

await run(new Map([
    ["feedbackAttachments", test_0_feedbackAttachments],
    ["feedbackBody", test_1_feedbackBody],
    ["feedbackField", test_2_feedbackField],
    ["feedbackReport", test_3_feedbackReport],
]));
