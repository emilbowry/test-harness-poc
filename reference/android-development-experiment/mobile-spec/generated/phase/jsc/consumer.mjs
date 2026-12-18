import { phase as call_phase_0 } from "@visaris/ontology";
// Generated native calls. Only inputs cross into the target process.
import {field, run} from "./runner.mjs";

function test_0_phase(input) {
    return call_phase_0(input);
}

run(new Map([
    ["phase", test_0_phase],
]));
