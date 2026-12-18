// Generated native calls. Only inputs cross into the target process.
import {field, run} from "./runner.mjs";

function test_0_actionAffordances(input, call_actionAffordances) {
    return call_actionAffordances(field(input, "state"), field(input, "actor"), field(input, "node"));
}

await run(new Map([
    ["actionAffordances", test_0_actionAffordances],
]));
