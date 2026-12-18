import { SyntaxKind } from "typescript7/unstable/ast";
import type {
    INativeNode,
} from "../../../engine/native/native.interfaces.ts";
import { kindProbe } from "../../../engine/native/native.ts";
import type {
    TNativeIsNodeStep,
} from "../../../engine/native/native.types.ts";
import { nodesUnder } from "../dedupe/dedupe.ts";
import type { TNativeFindingList } from "../dedupe/dedupe.types.ts";
import type { TNativeFileArmStep } from "../totality/totality.types.ts";
import type { TUnknownStep } from "./no-unknown.types.ts";

const outsideBoundary: TNativeIsNodeStep = (...args) => {
    const home: ReturnType<INativeNode["getSourceFile"]> = args[0]
        .getSourceFile();
    return !home.fileName.endsWith(".interfaces.ts");
};

const toUnknownFinding: TUnknownStep = (...args) => [
    args[0],
    "F-T",
    "authored unknown outside the boundary file class",
    "write the claimed kind; unknown is boundary vocabulary",
    null,
];

const noUnknownLint: TNativeFileArmStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const uProbe: TNativeIsNodeStep = kindProbe(SyntaxKind.UnknownKeyword);
    const marks: Array<INativeNode> = bag.filter(uProbe);
    const hits: Array<INativeNode> = marks.filter(outsideBoundary);
    const found: TNativeFindingList = hits.map(toUnknownFinding);
    return [found, args[1]];
};
export { noUnknownLint };
