// Generated native calls. Only inputs cross into the target process.
import {field, run} from "./runner.mjs";

function test_0_listAndReport(input, call_listAndReport) {
    return call_listAndReport(input);
}

function test_1_reportContent(input, call_reportContent) {
    return call_reportContent(input);
}

function test_2_resumeExport(input, call_resumeExport) {
    return call_resumeExport(input);
}

await run(new Map([
    ["listAndReport", test_0_listAndReport],
    ["reportContent", test_1_reportContent],
    ["resumeExport", test_2_resumeExport],
]));
