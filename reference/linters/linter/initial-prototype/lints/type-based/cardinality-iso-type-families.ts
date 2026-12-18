import type { ESLintUtils } from "@typescript-eslint/utils";
import type { Type } from "typescript";
import type {
    TAddBodyRefs,
    TAlias,
    TAliases,
    TBuildEntry,
    TCanExtract,
    TCollectNode,
    TConstraintCard,
    TEntry,
    TExitReport,
    TExpandRefs,
    TExtractEntry,
    TExtractNames,
    TFiberSig,
    TFindBody,
    TGetConstraint,
    TGetParams,
    THandleAlias,
    THandler,
    TIsConditionalAnn,
    TMakeCollector,
    TMakeExit,
    TMatchesAny,
    TProgramHandler,
    TReportMatches,
    TSameConstraintCard,
    TSharesRef,
    TTryBuildEntry,
    TTypeCard,
} from "./cardinality-iso-type-families.types";
import type { TCreate, TLintMeta, TMeta } from "../lints.types";

import { AST_NODE_TYPES, ESLintUtils as Utils } from "@typescript-eslint/utils";

import { field, lintMetaToMsg } from "../lints";

const LINT_META: TLintMeta = {
    rule: "local/cardinality-iso" + "-type-families",
    avoid: field(
        "avoid",
        "Two generic types over " +
            "the same domain whose " +
            "fibers are pointwise " +
            "cardinality-equal but " +
            "not structurally identical",
    ),
    fix: field(
        "fix",
        "Factor out the redundancy " +
            "into a single type family " +
            "indexed by an additional " +
            "discriminant parameter",
    ),
    flags: field(
        "flags",
        "Two or more generic " +
            "conditional types over " +
            "the same domain with " +
            "matching fiber signatures. " +
            "Multi-parameter generics " +
            "use the first constraint",
    ),
    philosophy: field(
        "philosophy",
        "Cardinality-isomorphic " +
            "type families are " +
            "redundant parallel " +
            "structures that should " +
            "be unified into a single " +
            "indexed family",
    ),
    pitfalls: field(
        "pitfalls",
        "Checks generic conditional " +
            "types with one or more " +
            "type parameters. Resolves " +
            "constraint aliases " +
            "transitively in the file",
    ),
    related: field(
        "related",
        "valid-container-type, " + "no-direct-type-alias",
    ),
};

const MSG: string = lintMetaToMsg(LINT_META);

const DESC: string = "Disallow cardinality-" + "isomorphic type families.";

const NAME_PAT: RegExp = /\b[A-Z][A-Za-z0-9]*\b/g;

const extractNames: TExtractNames = (text) => text.match(NAME_PAT) ?? [];

const typeCard: TTypeCard = (node) =>
    node.type === AST_NODE_TYPES.TSUnionType ? node.types.length : 1;

const fiberSig: TFiberSig = (node) =>
    node.type === AST_NODE_TYPES.TSConditionalType
        ? fiberSig(node.trueType) + "," + fiberSig(node.falseType)
        : String(typeCard(node));

const getParams: TGetParams = (node) => node.typeParameters?.params ?? [];

const getConstraint: TGetConstraint = (node) =>
    getParams(node).length === 0 ? undefined : getParams(node)[0].constraint;

const isConditionalAnn: TIsConditionalAnn = (ann) =>
    ann.type === AST_NODE_TYPES.TSConditionalType;

const buildEntry: TBuildEntry = (...args) => ({
    bodyText: args[0].sourceCode.getText(args[1].typeAnnotation),
    constraintNames: extractNames(args[0].sourceCode.getText(args[2])),
    file: args[0].filename,
    node: args[1],
    signature: fiberSig(args[1].typeAnnotation),
});

const canExtract: TCanExtract = (node) =>
    getConstraint(node) !== undefined && isConditionalAnn(node.typeAnnotation)
        ? getConstraint(node)
        : undefined;

const tryBuildEntry: TTryBuildEntry = (...args) =>
    args[2] ? buildEntry(args[0], args[1], args[2]) : null;

const extractEntry: TExtractEntry = (...args) =>
    tryBuildEntry(args[0], args[1], canExtract(args[1]));

const findBody: TFindBody = (...args) => {
    let body: string = "";
    for (const pair of args[1]) {
        if (pair[0] === args[0]) {
            body = pair[1];
        }
    }
    return body;
};

const addBodyRefs: TAddBodyRefs = (...args) => {
    const refs: ReadonlyArray<string> = extractNames(args[0]);
    for (const ref of refs) {
        args[1].add(ref);
    }
};

const expandRefs: TExpandRefs = (...args) => {
    const result: Set<string> = new Set(args[0]);
    for (const name of result) {
        const body: string = findBody(name, args[1]);
        if (body === "") {
            continue;
        }
        addBodyRefs(body, result);
    }
    return result;
};

const sharesRef: TSharesRef = (...args) => {
    let shared: boolean = false;
    for (const name of args[0]) {
        if (args[1].has(name)) {
            shared = true;
        }
    }
    return shared;
};

const collectNode: TCollectNode = (...args) => {
    const name: string = args[1].id.name;
    const body: string = args[0].sourceCode.getText(args[1].typeAnnotation);
    const file: string = args[0].filename;
    const alias: TAlias = [name, body, file];
    args[3].push(alias);
    const entry: TEntry | null = extractEntry(args[0], args[1]);
    if (entry !== null) {
        args[2].push(entry);
    }
};

const handleAlias: THandleAlias = (...args) =>
    collectNode(args[0], args[3], args[1], args[2]);

const makeCollector: TMakeCollector = (...args) =>
    (node) => handleAlias(args[2], args[0], args[1], node);

const constraintCard: TConstraintCard = (
    ...args
) => {
    const services: ESLintUtils.ParserServices =
        Utils.getParserServices(args[0]);
    const checker: ReturnType<
        typeof services.program.getTypeChecker
    > = services.program.getTypeChecker();
    const tsNode: ReturnType<
        typeof services.esTreeNodeToTSNodeMap.get
    > = services.esTreeNodeToTSNodeMap.get(
        args[1],
    );
    const tsType: Type =
        checker.getTypeAtLocation(tsNode);
    const cst: Type | undefined =
        tsType.getConstraint();
    return cst !== undefined && cst.isUnion()
        ? cst.types.length
        : -1;
};

const sameConstraintCard: TSameConstraintCard = (
    ...args
) => {
    const nodeA: TEntry["node"] = args[1].node;
    const nodeB: TEntry["node"] = args[2].node;
    if (
        !nodeA.typeParameters ||
        !nodeB.typeParameters ||
        nodeA.typeParameters.params.length === 0 ||
        nodeB.typeParameters.params.length === 0
    ) {
        return false;
    }
    const cardA: number = constraintCard(
        args[0],
        nodeA.typeParameters.params[0],
    );
    const cardB: number = constraintCard(
        args[0],
        nodeB.typeParameters.params[0],
    );
    return cardA >= 1 && cardA === cardB;
};

const matchesAny: TMatchesAny = (...args) => {
    const expanded: Set<string> = expandRefs(
        args[0].constraintNames,
        args[2],
    );
    let found: boolean = false;
    for (const other of args[1]) {
        const otherExp: Set<string> = expandRefs(
            other.constraintNames,
            args[2],
        );
        const shares: boolean = sharesRef(
            expanded,
            otherExp,
        );
        const sameSig: boolean =
            other.signature === args[0].signature;
        const diffBody: boolean =
            other.bodyText !== args[0].bodyText;
        if (shares && sameSig && diffBody) {
            found = true;
        }
        if (
            !shares &&
            sameSig &&
            diffBody &&
            sameConstraintCard(
                args[3],
                args[0],
                other,
            )
        ) {
            found = true;
        }
    }
    return found;
};

const reportMatches: TReportMatches = (...args) => {
    for (const entry of args[1]) {
        if (
            matchesAny(
                entry,
                args[1],
                args[2],
                args[3],
            )
        ) {
            args[0].report({
                messageId: "cardinalityIso",
                node: entry.node,
            });
        }
    }
};

const exitReport: TExitReport = (...args) =>
    reportMatches(args[2], args[0], args[1], args[2]);

const makeExit: TMakeExit = (...args) =>
    () => exitReport(args[0], args[1], args[2]);

const ALIAS: string = "TSTypeAliasDeclaration";

const entries: Array<TEntry> = [];
const aliases: TAliases = [];

const clearFile: (file: string) => void = (file) => {
    let idx: number = entries.length - 1;
    for (; idx >= 0; idx--) {
        if (entries[idx].file === file) {
            entries.splice(idx, 1);
        }
    }
    let aidx: number = aliases.length - 1;
    for (; aidx >= 0; aidx--) {
        if (aliases[aidx][2] === file) {
            aliases.splice(aidx, 1);
        }
    }
};

const create: TCreate<ESLintUtils.RuleModule<"cardinalityIso">> = (context) => {
    clearFile(context.filename);
    const collector: THandler = makeCollector(entries, aliases, context);
    const exit: TProgramHandler = makeExit(entries, aliases, context);
    return {
        [ALIAS]: collector,
        "Program:exit": exit,
    };
};

const META: TMeta<ESLintUtils.RuleModule<"cardinalityIso">> = {
    docs: { description: DESC },
    messages: { cardinalityIso: MSG },
    schema: [],
    type: "suggestion",
};

const rule: ESLintUtils.RuleModule<"cardinalityIso"> =
    Utils.RuleCreator.withoutDocs({
        create,
        meta: META,
    });

export { LINT_META };
export default rule;
