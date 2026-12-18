import { readFileSync, writeFileSync } from "node:fs";
const wrap = text => text.split("\n").flatMap(line => {
    const parts = [];
    while (line.length > 80) {
        const at = line.lastIndexOf(" ", 76);
        if (at < 1) break;
        parts.push(line.slice(0, at));
        line = "    " + line.slice(at + 1);
    }
    return [...parts, line];
}).join("\n");
const path = "src/generator/generator.types.ts";
let types = readFileSync(path, "utf8").replaceAll(" = TRequestId>", ">").replaceAll(" = TTraceList>", ">").replaceAll(" = TRequestId,", ",");
const traceTypes = ["TIdleStartState", "TIdleFirstState", "TIdleSecondState", "TIdleFinallyState", "TIdleDoneState", "TIdleState"];
types = types.replace(/type (\w+)([^=]*?)= ([\s\S]*?);/g, (all, name, params, body) => {
    for (const ref of traceTypes) body = body.replace(new RegExp(`\\b${ref}\\b(?!<)`, "g"), `${ref}<TTraceList>`);
    body = body.replace(/\b(TActiveState|TState)<I>/g, "$1<I, TTraceList>");
    if (name === "TListItem") body = body.replace(/\b(TRequest|TOutcome)\b/g, "$1<TRequestId>");
    return `type ${name}${params}= ${body};`;
});
writeFileSync(path, wrap(types));
const source = "src/generator/generator.ts";
writeFileSync(source, wrap(readFileSync(source, "utf8")));
