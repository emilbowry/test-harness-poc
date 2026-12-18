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
import {
    heldParentOf,
    kindHeldFor,
} from "../parametric-flow/parametric-flow.ts";
import type {
    THeldParentStep,
} from "../parametric-flow/parametric-flow.types.ts";
import { childBagOf } from "../refine/refine.ts";
import type { TNativeFileArmStep } from "../totality/totality.types.ts";
import type {
    TMaybeNodeProbeStep,
} from "../valid-mapped-pi/valid-mapped-pi.types.ts";
import type {
    TForeignStatementStep,
} from "./boundary-form.types.ts";
import type {
    TNodeFindingStep,
} from "../dedupe/dedupe.types.ts";

const isBoundaryPath: TNativeIsNodeStep = (...args) => {
    const home: ReturnType<INativeNode["getSourceFile"]> = args[0]
        .getSourceFile();
    return home.fileName.endsWith(".interfaces.ts");
};

const isInlineExportedInterface: TNativeIsNodeStep = (...args) => {
    const kids: Array<INativeNode> = childBagOf(args[0])[0];
    const exportProbe: TNativeIsNodeStep = kindProbe(
        SyntaxKind.ExportKeyword,
    );
    const marked: ReturnType<TNativeIsNodeStep> = kids.some(exportProbe);
    return args[0].kind === SyntaxKind.InterfaceDeclaration && marked;
};

const isBoundaryInlineExport: TNativeIsNodeStep = (...args) =>
    isInlineExportedInterface(args[0]) && isBoundaryPath(args[0]);

const isTopLevel: TNativeIsNodeStep = (...args) => {
    const held: ReturnType<THeldParentStep> = heldParentOf(args[0]);
    const probe: TMaybeNodeProbeStep = kindHeldFor(SyntaxKind.SourceFile);
    return probe(held[0]);
};

const isImportOrInterface: TNativeIsNodeStep = (...args) =>
    args[0].kind === SyntaxKind.ImportDeclaration ||
        args[0].kind === SyntaxKind.InterfaceDeclaration;

const isBoundaryLegalKind: TNativeIsNodeStep = (...args) =>
    isImportOrInterface(args[0]) ||
        args[0].kind === SyntaxKind.ExportDeclaration;

const isBoundaryStatement: TNativeIsNodeStep = (...args) =>
    isTopLevel(args[0]) && isBoundaryPath(args[0]);

const isStructuralNode: TNativeIsNodeStep = (...args) =>
    args[0].kind === SyntaxKind.SyntaxList ||
        args[0].kind === SyntaxKind.EndOfFile;

const isForeignKind: TNativeIsNodeStep = (...args) =>
    !isBoundaryLegalKind(args[0]) && !isStructuralNode(args[0]);

const isForeignBoundaryStatement: TNativeIsNodeStep = (...args) =>
    isBoundaryStatement(args[0]) && isForeignKind(args[0]);

const toExportFinding: TNodeFindingStep<
    "inline export scatters the boundary surface",
    "export through the single grouped export type statement"
> = (...args) => [
    args[0],
    "T1",
    "inline export scatters the boundary surface",
    "export through the single grouped export type statement",
    null,
];

const toForeignFinding: TForeignStatementStep = (...args) => [
    args[0],
    "T1",
    "non-interface declaration in the boundary file",
    "the boundary holds external contracts and imports only",
    null,
];

const exportArm: TNativeFileArmStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const hits: Array<INativeNode> = bag.filter(isBoundaryInlineExport);
    const found: TNativeFindingList = hits.map(toExportFinding);
    return [found, args[1]];
};

const statementArm: TNativeFileArmStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const hits: Array<INativeNode> = bag
        .filter(isForeignBoundaryStatement);
    const found: TNativeFindingList = hits.map(toForeignFinding);
    return [found, args[1]];
};

const boundaryFormLint: TNativeFileArmStep = (...args) => {
    const exports: ReturnType<TNativeFileArmStep> = exportArm(
        args[0],
        args[1],
    );
    const foreigns: ReturnType<TNativeFileArmStep> = statementArm(
        args[0],
        args[1],
    );
    const merged: TNativeFindingList = exports[0].concat(foreigns[0]);
    return [merged, args[1]];
};
export { boundaryFormLint };
