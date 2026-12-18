import { SyntaxKind } from "typescript7/unstable/ast";
import type {
    INativeNode,
} from "../../../engine/native/native.interfaces.ts";
import type {
    TNativeIsNodeStep,
} from "../../../engine/native/native.types.ts";
import { nodesUnder } from "../dedupe/dedupe.ts";
import type { TNativeFindingList } from "../dedupe/dedupe.types.ts";
import type { TNativeFileArmStep } from "../totality/totality.types.ts";
import type {
    TModuleDeclStep,
} from "./no-fiat-nominal.types.ts";
import type {
    TNodeFindingStep,
} from "../dedupe/dedupe.types.ts";

const isInteriorInterface: TNativeIsNodeStep = (...args) => {
    const home: ReturnType<INativeNode["getSourceFile"]> = args[0]
        .getSourceFile();
    const inland: ReturnType<TNativeIsNodeStep> = !home.fileName
        .endsWith(".interfaces.ts");
    return args[0].kind === SyntaxKind.InterfaceDeclaration && inland;
};

const isEnumDecl: TNativeIsNodeStep = (...args) =>
    args[0].kind === SyntaxKind.EnumDeclaration;

const isClassDecl: TNativeIsNodeStep = (...args) =>
    args[0].kind === SyntaxKind.ClassDeclaration ||
        args[0].kind === SyntaxKind.ClassExpression;

const isModuleDecl: TNativeIsNodeStep = (...args) =>
    args[0].kind === SyntaxKind.ModuleDeclaration;

const toInterfaceFinding: TNodeFindingStep<
    "interface outside the boundary file class",
    "model interior data as witnessed aliases in the types file"
> = (...args) => [
    args[0],
    "F-T",
    "interface outside the boundary file class",
    "model interior data as witnessed aliases in the types file",
    null,
];

const toEnumFinding: TNodeFindingStep<
    "enum mints labels with no structural witness",
    "declare a named literal union in the types file instead"
> = (...args) => [
    args[0],
    "F-T",
    "enum mints labels with no structural witness",
    "declare a named literal union in the types file instead",
    null,
];

const toClassFinding: TNodeFindingStep<
    "class mints nominal identity by declaration",
    "decompose into a named product type plus named arrows"
> = (...args) => [
    args[0],
    "F-T",
    "class mints nominal identity by declaration",
    "decompose into a named product type plus named arrows",
    null,
];

const toModuleFinding: TModuleDeclStep = (...args) => [
    args[0],
    "F-T",
    "namespace or module declaration is a fiat scope device",
    "replace the scope with witnessed structure in the types file",
    null,
];

const interiorInterfaceArm: TNativeFileArmStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const hits: Array<INativeNode> = bag.filter(isInteriorInterface);
    const found: TNativeFindingList = hits.map(toInterfaceFinding);
    return [found, args[1]];
};

const enumArm: TNativeFileArmStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const hits: Array<INativeNode> = bag.filter(isEnumDecl);
    const found: TNativeFindingList = hits.map(toEnumFinding);
    return [found, args[1]];
};

const classArm: TNativeFileArmStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const hits: Array<INativeNode> = bag.filter(isClassDecl);
    const found: TNativeFindingList = hits.map(toClassFinding);
    return [found, args[1]];
};

const moduleArm: TNativeFileArmStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const hits: Array<INativeNode> = bag.filter(isModuleDecl);
    const found: TNativeFindingList = hits.map(toModuleFinding);
    return [found, args[1]];
};

const noFiatNominalLint: TNativeFileArmStep = (...args) => {
    const interfaces: ReturnType<TNativeFileArmStep> = interiorInterfaceArm(
        args[0],
        args[1],
    );
    const enums: ReturnType<TNativeFileArmStep> = enumArm(args[0], args[1]);
    const classes: ReturnType<TNativeFileArmStep> = classArm(
        args[0],
        args[1],
    );
    const modules: ReturnType<TNativeFileArmStep> = moduleArm(
        args[0],
        args[1],
    );
    const merged: TNativeFindingList = interfaces[0].concat(
        enums[0],
        classes[0],
        modules[0],
    );
    return [merged, args[1]];
};
export { noFiatNominalLint };
