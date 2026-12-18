import type { ESLintUtils } from "@typescript-eslint/utils";
import type {
    TBuildFromFunc,
    TBuildFuncEntry,
    TCheckCoherence,
    TCountMember,
    TCountMembers,
    TSumMembers,
    TExtractFunc,
    TExtractFuncs,
    TFindByName,
    TFindInverse,
    TFuncEntry,
    TGetArgsRef,
    TGetCard,
    TGetCodomain,
    TGetInlineDomain,
    TGetRefName,
    TInverseMatches,
    TMakeExit,
    TMakeHandler,
    TNameEquals,
    TReportPair,
    TResolveDomain,
    TShouldCheck,
    TResolveTuple,
    TShouldReport,
    TTypeEntry,
} from "./fibre-coherence.types";
import type { TCreate, TLintMeta, TMeta } from "../lints.types";

import { AST_NODE_TYPES, ESLintUtils as Utils } from "@typescript-eslint/utils";

import { field, lintMetaToMsg } from "../lints";

const LINT_META: TLintMeta = {
    rule: "local/fibre-coherence",
    avoid: field(
        "avoid",
        "Declaring a pair of " +
            "function types that form " +
            "an isomorphism between " +
            "types of different " +
            "cardinalities",
    ),
    fix: field(
        "fix",
        "Either match the domain " +
            "and codomain cardinalities " +
            "or remove the reverse " +
            "mapping to reclassify " +
            "the edge as a section",
    ),
    flags: field(
        "flags",
        "Two function type aliases " +
            "where one maps A to B " +
            "and another maps B to A " +
            "but |A| differs from |B|",
    ),
    philosophy: field(
        "philosophy",
        "A bijection between sets " +
            "of different cardinality " +
            "is a contradiction. If " +
            "both directions exist " +
            "the edge is classified " +
            "as an isomorphism and " +
            "cardinalities must match",
    ),
    pitfalls: field(
        "pitfalls",
        "Only checks function type " +
            "aliases with rest-params " +
            "tuple form pointing to " +
            "named single-element " +
            "tuple types. Cardinality " +
            "counted from direct " +
            "union members only",
    ),
    related: field(
        "related",
        "valid-container-type, " + "require-rest-params-tuple",
    ),
};

const MSG: string = lintMetaToMsg(LINT_META);

const DESC: string =
    "Disallow isomorphic function " +
    "type pairs with mismatched " +
    "cardinalities.";

const getRefName: TGetRefName = (node) =>
    node.type === AST_NODE_TYPES.TSTypeReference &&
    node.typeName.type === AST_NODE_TYPES.Identifier
        ? node.typeName.name
        : undefined;

const resolveTuple: TResolveTuple = (node) =>
    node.type === AST_NODE_TYPES.TSTupleType && node.elementTypes.length === 1
        ? getRefName(node.elementTypes[0])
        : undefined;

const nameEquals: TNameEquals = (name) => (ent) => ent.name === name;

const findByName: TFindByName = (...args) => args[0].find(nameEquals(args[1]));

const resolveDomain: TResolveDomain = (...args) => {
    const found: TTypeEntry | undefined = findByName(args[0], args[1]);
    return found ? resolveTuple(found.ann) : undefined;
};

const getArgsRef: TGetArgsRef = (node) =>
    node.params.length === 1 &&
    node.params[0].type === AST_NODE_TYPES.RestElement &&
    node.params[0].typeAnnotation
        ? getRefName(node.params[0].typeAnnotation.typeAnnotation)
        : undefined;

const getCodomain: TGetCodomain = (node) =>
    node.returnType ? getRefName(node.returnType.typeAnnotation) : undefined;

const getInlineDomain: TGetInlineDomain = (node) =>
    node.params.length === 1 &&
    node.params[0].type === AST_NODE_TYPES.RestElement &&
    node.params[0].typeAnnotation
        ? resolveTuple(node.params[0].typeAnnotation.typeAnnotation)
        : undefined;

const extractFunc: TExtractFunc = (...args) =>
    buildFuncEntry(args[1], args[1].typeAnnotation, args[0]);

const buildFromFunc: TBuildFromFunc = (...args) => {
    const ref: string | undefined = getArgsRef(args[1]);
    const domain: string | undefined = ref
        ? resolveDomain(args[2], ref)
        : getInlineDomain(args[1]);
    const codomain: string | undefined = getCodomain(args[1]);
    const typeEnt: TTypeEntry | undefined =
        findByName(args[2], args[0].id.name);
    const file: string = typeEnt?.file ?? "";
    return domain && codomain
        ? {
            name: args[0].id.name,
            file,
            domain,
            codomain,
            node: args[0],
        }
        : undefined;
};

const buildFuncEntry: TBuildFuncEntry = (...args) =>
    args[1].type === AST_NODE_TYPES.TSFunctionType
        ? buildFromFunc(args[0], args[1], args[2])
        : undefined;

const extractFuncs: TExtractFuncs = (...args) => {
    const result: Array<TFuncEntry> = [];
    for (const entry of args[0]) {
        const func: TFuncEntry | undefined = extractFunc(args[0], entry.node);
        if (func) {
            result.push(func);
        }
    }
    return result;
};

const countMember: TCountMember = (...args) =>
    args[0].type ===
        AST_NODE_TYPES.TSTypeReference &&
    args[0].typeName.type ===
        AST_NODE_TYPES.Identifier
        ? getCard(args[1], args[0].typeName.name)
        : 1;

const sumMembers: TSumMembers = (...args) => {
    let sum: number = 0;
    for (const member of args[0]) {
        sum += countMember(member, args[1]);
    }
    return sum;
};

const countMembers: TCountMembers = (...args) =>
    args[0].type === AST_NODE_TYPES.TSUnionType
        ? sumMembers(args[0].types, args[1])
        : args[0].type ===
              AST_NODE_TYPES.TSLiteralType
            ? 1
            : args[0].type ===
                      AST_NODE_TYPES.TSTypeReference &&
                  args[0].typeName.type ===
                      AST_NODE_TYPES.Identifier
                ? getCard(
                    args[1],
                    args[0].typeName.name,
                )
                : -1;

const getCard: TGetCard = (...args) => {
    const found: TTypeEntry | undefined = findByName(args[0], args[1]);
    return found ? countMembers(found.ann, args[0]) : -1;
};

const inverseMatches: TInverseMatches = (func) => (other) =>
    other.domain === func.codomain &&
    other.codomain === func.domain &&
    other.name !== func.name;

const findInverse: TFindInverse = (...args) =>
    args[0].find(inverseMatches(args[1]));

const shouldReport: TShouldReport = (...args) =>
    getCard(args[0], args[1].domain) >= 1 &&
    getCard(args[0], args[1].codomain) >= 1 &&
    getCard(args[0], args[1].domain) !== getCard(args[0], args[1].codomain);

const reportPair: TReportPair = (...args) => {
    const file: string = args[0].filename;
    if (args[1].file === file) {
        args[0].report({
            messageId: "fibreCoherence",
            node: args[1].node,
        });
    }
    if (args[2].file === file) {
        args[0].report({
            messageId: "fibreCoherence",
            node: args[2].node,
        });
    }
};

const shouldCheck: TShouldCheck =
    (...args) =>
        (args[0].file === args[2] ||
            args[1].file === args[2]) &&
        args[0].name <= args[1].name;

const checkCoherence: TCheckCoherence = (...args) => {
    const file: string = args[0].filename;
    const funcs: Array<TFuncEntry> = extractFuncs(args[1]);
    for (const func of funcs) {
        const inv: TFuncEntry | undefined =
            findInverse(funcs, func);
        if (!inv) {
            continue;
        }
        if (
            shouldCheck(func, inv, file) &&
            shouldReport(args[1], func)
        ) {
            reportPair(args[0], func, inv);
        }
    }
};

const ALIAS: string = "TSTypeAliasDeclaration";

const types: Array<TTypeEntry> = [];

const clearFile: (file: string) => void = (file) => {
    let idx: number = types.length - 1;
    for (; idx >= 0; idx--) {
        if (types[idx].file === file) {
            types.splice(idx, 1);
        }
    }
};

const makeHandler: TMakeHandler =
    (...args) =>
        (node) =>
            args[0].push({
                name: node.id.name,
                file: args[1],
                node,
                ann: node.typeAnnotation,
            });

const makeExit: TMakeExit =
    (...args) =>
        () =>
            checkCoherence(args[0], args[1]);

const create: TCreate<ESLintUtils.RuleModule<"fibreCoherence">> = (context) => {
    clearFile(context.filename);
    return {
        [ALIAS]: makeHandler(types, context.filename),
        "Program:exit": makeExit(context, types),
    };
};

const META: TMeta<ESLintUtils.RuleModule<"fibreCoherence">> = {
    docs: { description: DESC },
    messages: {
        fibreCoherence: MSG,
    },
    schema: [],
    type: "suggestion",
};

const rule: ESLintUtils.RuleModule<"fibreCoherence"> =
    Utils.RuleCreator.withoutDocs({
        create,
        meta: META,
    });

export { LINT_META };
export default rule;
