import { SyntaxKind } from "typescript7/unstable/ast";
import type {
    INativeNode,
} from "../../../engine/native/native.interfaces.ts";
import type {
    TNativeIsNodeStep,
} from "../../../engine/native/native.types.ts";
import { nodesUnder } from "../dedupe/dedupe.ts";
import type { TNativeFindingList } from "../dedupe/dedupe.types.ts";
import {
    heldParentOf,
    kindHeldFor,
} from "../parametric-flow/parametric-flow.ts";
import type {
    THeldParentStep,
} from "../parametric-flow/parametric-flow.types.ts";
import type { TNativeFileArmStep } from "../totality/totality.types.ts";
import type {
    TMaybeNodeProbeStep,
} from "../valid-mapped-pi/valid-mapped-pi.types.ts";
import type { TLocalImportStep } from "./no-local-boundary-imports.types.ts";

const isBoundaryPath: TNativeIsNodeStep = (...args) => {
    const home: ReturnType<INativeNode["getSourceFile"]> = args[0]
        .getSourceFile();
    return home.fileName.endsWith(".interfaces.ts");
};

const isImportSource: TNativeIsNodeStep = (...args) => {
    const held: ReturnType<THeldParentStep> = heldParentOf(args[0]);
    const probe: TMaybeNodeProbeStep = kindHeldFor(
        SyntaxKind.ImportDeclaration,
    );
    const sourced: ReturnType<TMaybeNodeProbeStep> = probe(held[0]);
    return args[0].kind === SyntaxKind.StringLiteral && sourced;
};

const isLocalImportText: TNativeIsNodeStep = (...args) => {
    const raw: ReturnType<INativeNode["getText"]> = args[0].getText();
    const cut: ReturnType<INativeNode["getText"]> = raw.slice(1);
    return cut.startsWith(".") || cut.startsWith("/");
};

const isBoundaryImportSource: TNativeIsNodeStep = (...args) =>
    isBoundaryPath(args[0]) && isImportSource(args[0]);

const isLocalBoundaryImport: TNativeIsNodeStep = (...args) =>
    isBoundaryImportSource(args[0]) && isLocalImportText(args[0]);

const toLocalImportFinding: TLocalImportStep = (...args) => [
    args[0],
    "T1",
    "non-external import in the boundary file",
    "the boundary holds external imports only",
    null,
];

const noLocalBoundaryImportsLint: TNativeFileArmStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const hits: Array<INativeNode> = bag.filter(isLocalBoundaryImport);
    const found: TNativeFindingList = hits.map(toLocalImportFinding);
    return [found, args[1]];
};
export { noLocalBoundaryImportsLint };
