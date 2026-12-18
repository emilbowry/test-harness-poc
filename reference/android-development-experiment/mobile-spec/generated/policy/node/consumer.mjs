// Generated native calls. Only inputs cross into the target process.
import {field, run} from "./runner.mjs";

function test_0_configuredRole(input, call_configuredRole) {
    return call_configuredRole(field(input, "configuration"), field(input, "position"));
}

function test_1_phasePresentation(input, call_phasePresentation) {
    return call_phasePresentation(field(input, "configuration"), field(input, "position"));
}

await run(new Map([
    ["configuredRole", test_0_configuredRole],
    ["phasePresentation", test_1_phasePresentation],
]));
