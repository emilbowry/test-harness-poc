// Generated native calls. Only inputs cross into the target process.
import {field, run} from "./runner.mjs";

function test_0_administerCohort(input, call_administerCohort) {
    return call_administerCohort(input);
}

function test_1_chronologyCompare(input, call_chronologyCompare) {
    return call_chronologyCompare(input);
}

function test_2_decodeProposal(input, call_decodeProposal) {
    return call_decodeProposal(input);
}

function test_3_deriveIdentities(input, call_deriveIdentities) {
    return call_deriveIdentities(input);
}

function test_4_initialiseAndAdmit(input, call_initialiseAndAdmit) {
    return call_initialiseAndAdmit(input);
}

function test_5_noteCodec(input, call_noteCodec) {
    return call_noteCodec(input);
}

function test_6_openWorkflow(input, call_openWorkflow) {
    return call_openWorkflow(input);
}

function test_7_packetAlgebra(input, call_packetAlgebra) {
    return call_packetAlgebra(input);
}

function test_8_recoverCheckout(input, call_recoverCheckout) {
    return call_recoverCheckout(input);
}

function test_9_storeEvidence(input, call_storeEvidence) {
    return call_storeEvidence(input);
}

await run(new Map([
    ["administerCohort", test_0_administerCohort],
    ["chronologyCompare", test_1_chronologyCompare],
    ["decodeProposal", test_2_decodeProposal],
    ["deriveIdentities", test_3_deriveIdentities],
    ["initialiseAndAdmit", test_4_initialiseAndAdmit],
    ["noteCodec", test_5_noteCodec],
    ["openWorkflow", test_6_openWorkflow],
    ["packetAlgebra", test_7_packetAlgebra],
    ["recoverCheckout", test_8_recoverCheckout],
    ["storeEvidence", test_9_storeEvidence],
]));
