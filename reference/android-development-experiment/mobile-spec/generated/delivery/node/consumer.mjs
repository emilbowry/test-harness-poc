// Generated native calls. Only inputs cross into the target process.
import {field, run} from "./runner.mjs";

function test_0_decisionAtCommit(input, call_decisionAtCommit) {
    return call_decisionAtCommit(input);
}

function test_1_outbound(input, call_outbound) {
    return call_outbound(input);
}

function test_2_packet(input, call_packet) {
    return call_packet(input);
}

function test_3_retry(input, call_retry) {
    return call_retry(input);
}

await run(new Map([
    ["decisionAtCommit", test_0_decisionAtCommit],
    ["outbound", test_1_outbound],
    ["packet", test_2_packet],
    ["retry", test_3_retry],
]));
