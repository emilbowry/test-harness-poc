// Generated native calls. Only inputs cross into the target process.
import {field, run} from "./runner.mjs";

function test_0_breakdown(input, call_breakdown) {
    return call_breakdown(input);
}

function test_1_editor(input, call_editor) {
    return call_editor(input);
}

function test_2_groupDraft(input, call_groupDraft) {
    return call_groupDraft(input);
}

await run(new Map([
    ["breakdown", test_0_breakdown],
    ["editor", test_1_editor],
    ["groupDraft", test_2_groupDraft],
]));
