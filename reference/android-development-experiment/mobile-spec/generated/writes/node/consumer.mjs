// Generated native calls. Only inputs cross into the target process.
import {field, run} from "./runner.mjs";

function test_0_availableWrites(input, call_availableWrites) {
    return call_availableWrites(input);
}

function test_1_localCommit(input, call_localCommit) {
    return call_localCommit(input);
}

function test_2_phaseAtInstant(input, call_phaseAtInstant) {
    return call_phaseAtInstant(input);
}

function test_3_visitTime(input, call_visitTime) {
    return call_visitTime(input);
}

function test_4_writeContribution(input, call_writeContribution) {
    return call_writeContribution(input);
}

await run(new Map([
    ["availableWrites", test_0_availableWrites],
    ["localCommit", test_1_localCommit],
    ["phaseAtInstant", test_2_phaseAtInstant],
    ["visitTime", test_3_visitTime],
    ["writeContribution", test_4_writeContribution],
]));
