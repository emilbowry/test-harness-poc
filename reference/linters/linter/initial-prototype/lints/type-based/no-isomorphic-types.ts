import type { TSESTree } from "@typescript-eslint/utils";
import type { ESLintUtils } from "@typescript-eslint/utils";
import type {
    TAlias,
    TAliases,
    TAliasMatch,
    TCanonical,
    TCanonicalList,
    TCanonicalParams,
    TCheckMatch,
    TClearFile,
    TCollectNode,
    TCollected,
    TCondBody,
    TDispatch,
    TExpandAlias,
    TExpandBody,
    TExitReport,
    TExtractParamNames,
    TFormatRef,
    TFuncBody,
    THandler,
    TIdxBody,
    TMakeCollector,
    TMakeExit,
    TMappedBody,
    TParamCanonical,
    TParamIndex,
    TProgramHandler,
    TReportMatches,
    TResolveAlias,
    TRest,
    TTemplateLit,
    TTryArray,
    TTryConditional,
    TTryFunction,
    TTryIndexAccess,
    TTryInfer,
    TTryIntersection,
    TTryKeyword,
    TTryLiteral,
    TTryMapped,
    TTryTuple,
    TTryTypeOp,
    TTryTypeQuery,
    TTryTypeRef,
    TTryUnion,
    TTypeRefBody,
} from "./no-isomorphic-types.types";
import type {
    TCreate,
    TLintMeta,
    TMeta,
} from "../lints.types";

import {
    AST_NODE_TYPES,
    ESLintUtils as Utils,
} from "@typescript-eslint/utils";

import { field, lintMetaToMsg } from "../lints";

const LINT_META: TLintMeta = {
    rule: "local/no-isomorphic-types",
    avoid: field(
        "avoid",
        "Declaring type aliases " +
            "that are structurally " +
            "identical to other " +
            "type aliases",
    ),
    fix: field(
        "fix",
        "Remove the duplicate " +
            "and reuse the existing " +
            "type alias",
    ),
    flags: field(
        "flags",
        "Two or more type aliases " +
            "with different names " +
            "whose canonical AST " +
            "forms are identical " +
            "after union and " +
            "intersection sorting",
    ),
    philosophy: field(
        "philosophy",
        "Isomorphic types are " +
            "redundant structure. " +
            "Each canonical form " +
            "should have exactly " +
            "one name in the " +
            "codebase",
    ),
    pitfalls: field(
        "pitfalls",
        "Does not canonicalize " +
            "object type members. " +
            "Resolves within-file " +
            "aliases transitively " +
            "with cycle detection",
    ),
    related: field(
        "related",
        "valid-container-type, " +
            "no-direct-type-alias",
    ),
};

const MSG: string = lintMetaToMsg(LINT_META);

const DESC: string =
    "Disallow structurally " +
    "isomorphic type aliases.";

const KW_VOID: string = "void";
const KW_UNKNOWN: string = "unknown";
const KW_ANY: string = "any";

let activeParams: ReadonlyArray<string> = [];

const paramIndex: TParamIndex = (...args) => {
    let idx: number = 0;
    for (const param of activeParams) {
        if (param === args[0]) {
            return idx;
        }
        idx++;
    }
    return -1;
};

const kwPrimitive: TTryKeyword = (node) =>
    node.type ===
    AST_NODE_TYPES.TSStringKeyword
        ? "string"
        : node.type ===
          AST_NODE_TYPES.TSNumberKeyword
            ? "number"
            : node.type ===
              AST_NODE_TYPES.TSBooleanKeyword
                ? "boolean"
                : node.type ===
                  AST_NODE_TYPES.TSVoidKeyword
                    ? KW_VOID
                    : undefined;

const kwSpecial: TTryKeyword = (node) =>
    node.type ===
    AST_NODE_TYPES.TSUndefinedKeyword
        ? "undefined"
        : node.type ===
          AST_NODE_TYPES.TSNullKeyword
            ? "null"
            : node.type ===
              AST_NODE_TYPES.TSNeverKeyword
                ? "never"
                : node.type ===
                  AST_NODE_TYPES.TSUnknownKeyword
                    ? KW_UNKNOWN
                    : undefined;

const kwOther: TTryKeyword = (node) =>
    node.type === AST_NODE_TYPES.TSAnyKeyword
        ? KW_ANY
        : node.type ===
          AST_NODE_TYPES.TSBigIntKeyword
            ? "bigint"
            : node.type ===
              AST_NODE_TYPES.TSSymbolKeyword
                ? "symbol"
                : node.type ===
                  AST_NODE_TYPES.TSObjectKeyword
                    ? "object"
                    : undefined;

const tryKeyword: TTryKeyword = (node) =>
    kwPrimitive(node) ??
    kwSpecial(node) ??
    kwOther(node);

const aliasMatch: TAliasMatch =
    (name) => (pair) =>
        pair[0] === name;

const resolveAlias: TResolveAlias = (
    ...args
) => {
    const found: TAlias | undefined =
        args[1].find(aliasMatch(args[0]));
    return found ? found[1] : undefined;
};

const expandBody: TExpandBody = (...args) => {
    args[3].add(args[0]);
    const result: string = canonical(
        args[1],
        args[2],
        args[3],
    );
    args[3].delete(args[0]);
    return result;
};

const expandAlias: TExpandAlias = (...args) => {
    const body: TSESTree.TypeNode | undefined =
        args[2].has(args[0])
            ? undefined
            : resolveAlias(args[0], args[1]);
    return body
        ? expandBody(
            args[0],
            body,
            args[1],
            args[2],
        )
        : undefined;
};

const formatRef: TFormatRef = (...args) =>
    args[1].length > 0
        ? args[0] +
          "<" +
          canonicalList(
              args[1],
              args[2],
              args[3],
          ).join(",") +
          ">"
        : args[0];

const typeRefBody: TTypeRefBody = (...args) => {
    const pIdx: number = paramIndex(args[0]);
    return pIdx >= 0
        ? "$" + String(pIdx)
        : expandAlias(
            args[0],
            args[2],
            args[3],
        ) ??
          formatRef(
            args[0],
            args[1].typeArguments?.params ??
                [],
            args[2],
            args[3],
          );
};

const tryTypeRef: TTryTypeRef = (...args) =>
    args[0].type !==
    AST_NODE_TYPES.TSTypeReference
        ? undefined
        : args[0].typeName.type !==
          AST_NODE_TYPES.Identifier
            ? undefined
            : typeRefBody(
                args[0].typeName.name,
                args[0],
                args[1],
                args[2],
            );

const tryTuple: TTryTuple = (...args) =>
    args[0].type !== AST_NODE_TYPES.TSTupleType
        ? undefined
        : "[" +
          canonicalList(
              args[0].elementTypes,
              args[1],
              args[2],
          ).join(",") +
          "]";

const paramCanonical: TParamCanonical = (
    ...args
) =>
    (args[0].type ===
        AST_NODE_TYPES.Identifier ||
        args[0].type ===
            AST_NODE_TYPES.RestElement) &&
    args[0].typeAnnotation
        ? canonical(
            args[0].typeAnnotation
                .typeAnnotation,
            args[1],
            args[2],
        )
        : KW_ANY;

const canonicalParams: TCanonicalParams = (
    ...args
) => {
    const result: Array<string> = [];
    for (const param of args[0]) {
        result.push(
            paramCanonical(
                param,
                args[1],
                args[2],
            ),
        );
    }
    return result;
};

const funcBody: TFuncBody = (...args) =>
    "(" +
    canonicalParams(
        args[0].params,
        args[1],
        args[2],
    ).join(",") +
    ")=>" +
    (args[0].returnType
        ? canonical(
            args[0].returnType
                .typeAnnotation,
            args[1],
            args[2],
        )
        : KW_VOID);

const tryFunction: TTryFunction = (...args) =>
    args[0].type !==
    AST_NODE_TYPES.TSFunctionType
        ? undefined
        : funcBody(args[0], args[1], args[2]);

const tryUnion: TTryUnion = (...args) =>
    args[0].type !== AST_NODE_TYPES.TSUnionType
        ? undefined
        : canonicalList(
            args[0].types,
            args[1],
            args[2],
        )
            .sort()
            .join("|");

const tryIntersection: TTryIntersection = (
    ...args
) =>
    args[0].type !==
    AST_NODE_TYPES.TSIntersectionType
        ? undefined
        : canonicalList(
            args[0].types,
            args[1],
            args[2],
        )
            .sort()
            .join("&");

const tryLiteral: TTryLiteral = (node) =>
    node.type !== AST_NODE_TYPES.TSLiteralType
        ? undefined
        : node.literal.type ===
          AST_NODE_TYPES.Literal
            ? "lit(" +
              String(node.literal.value) +
              ")"
            : "lit(tmpl)";

const tryArray: TTryArray = (...args) =>
    args[0].type !== AST_NODE_TYPES.TSArrayType
        ? undefined
        : "Array<" +
          canonical(
              args[0].elementType,
              args[1],
              args[2],
          ) +
          ">";

const condBody: TCondBody = (...args) =>
    canonical(
        args[0].checkType,
        args[1],
        args[2],
    ) +
    " extends " +
    canonical(
        args[0].extendsType,
        args[1],
        args[2],
    ) +
    "?" +
    canonical(
        args[0].trueType,
        args[1],
        args[2],
    ) +
    ":" +
    canonical(
        args[0].falseType,
        args[1],
        args[2],
    );

const tryConditional: TTryConditional = (
    ...args
) =>
    args[0].type !==
    AST_NODE_TYPES.TSConditionalType
        ? undefined
        : condBody(args[0], args[1], args[2]);

const mappedBody: TMappedBody = (...args) =>
    "{[in " +
    canonical(
        args[0].constraint,
        args[1],
        args[2],
    ) +
    "]:" +
    (args[0].typeAnnotation
        ? canonical(
            args[0].typeAnnotation,
            args[1],
            args[2],
        )
        : KW_ANY) +
    "}";

const tryMapped: TTryMapped = (...args) =>
    args[0].type !== AST_NODE_TYPES.TSMappedType
        ? undefined
        : mappedBody(args[0], args[1], args[2]);

const tryInfer: TTryInfer = (node) =>
    node.type === AST_NODE_TYPES.TSInferType
        ? "infer"
        : undefined;

const tryTypeOp: TTryTypeOp = (...args) =>
    args[0].type !==
    AST_NODE_TYPES.TSTypeOperator
        ? undefined
        : args[0].operator +
          " " +
          (args[0].typeAnnotation
              ? canonical(
                  args[0].typeAnnotation,
                  args[1],
                  args[2],
              )
              : KW_UNKNOWN);

const idxBody: TIdxBody = (...args) =>
    canonical(
        args[0].objectType,
        args[1],
        args[2],
    ) +
    "[" +
    canonical(
        args[0].indexType,
        args[1],
        args[2],
    ) +
    "]";

const tryIndexAccess: TTryIndexAccess = (
    ...args
) =>
    args[0].type !==
    AST_NODE_TYPES.TSIndexedAccessType
        ? undefined
        : idxBody(args[0], args[1], args[2]);

const tryTypeQuery: TTryTypeQuery = (node) =>
    node.type === AST_NODE_TYPES.TSTypeQuery
        ? "typeof(" +
          node.exprName.type +
          ")"
        : undefined;

const tryTemplateLit: TTemplateLit = (
    ...args
) =>
    args[0].type !==
    AST_NODE_TYPES.TSTemplateLiteralType
        ? undefined
        : "tmpl(" +
          canonicalList(
              args[0].types,
              args[1],
              args[2],
          ).join(",") +
          ")";

const tryRest: TRest = (...args) =>
    args[0].type !== AST_NODE_TYPES.TSRestType
        ? undefined
        : "..." +
          canonical(
              args[0].typeAnnotation,
              args[1],
              args[2],
          );

const dispatchRef: TDispatch = (...args) =>
    tryTypeRef(args[0], args[1], args[2]) ??
    tryTuple(args[0], args[1], args[2]) ??
    tryFunction(args[0], args[1], args[2]);

const dispatchSet: TDispatch = (...args) =>
    tryUnion(args[0], args[1], args[2]) ??
    tryIntersection(
        args[0],
        args[1],
        args[2],
    ) ??
    tryArray(args[0], args[1], args[2]);

const dispatchCond: TDispatch = (...args) =>
    tryConditional(
        args[0],
        args[1],
        args[2],
    ) ??
    tryMapped(args[0], args[1], args[2]) ??
    tryInfer(args[0]);

const dispatchMisc: TDispatch = (...args) =>
    tryTypeOp(args[0], args[1], args[2]) ??
    tryIndexAccess(
        args[0],
        args[1],
        args[2],
    ) ??
    tryTypeQuery(args[0]);

const dispatchExtra: TDispatch = (...args) =>
    tryTemplateLit(
        args[0],
        args[1],
        args[2],
    ) ??
    tryRest(args[0], args[1], args[2]);

const dispatchPrimary: TDispatch = (...args) =>
    tryKeyword(args[0]) ??
    tryLiteral(args[0]) ??
    dispatchRef(args[0], args[1], args[2]) ??
    dispatchSet(args[0], args[1], args[2]);

const dispatchSecondary: TDispatch = (
    ...args
) =>
    dispatchCond(
        args[0],
        args[1],
        args[2],
    ) ??
    dispatchMisc(
        args[0],
        args[1],
        args[2],
    ) ??
    dispatchExtra(
        args[0],
        args[1],
        args[2],
    );

const canonical: TCanonical = (...args) =>
    dispatchPrimary(
        args[0],
        args[1],
        args[2],
    ) ??
    dispatchSecondary(
        args[0],
        args[1],
        args[2],
    ) ??
    args[0].type;

const canonicalList: TCanonicalList = (
    ...args
) => {
    const result: Array<string> = [];
    for (const elem of args[0]) {
        result.push(
            canonical(elem, args[1], args[2]),
        );
    }
    return result;
};

const extractParamNames: TExtractParamNames = (
    ...args
) => {
    const result: Array<string> = [];
    const params: ReadonlyArray<
        TSESTree.TSTypeParameter
    > | undefined =
        args[0].typeParameters?.params;
    if (params) {
        for (const param of params) {
            result.push(param.name.name);
        }
    }
    return result;
};

const collectNode: TCollectNode = (...args) => {
    const name: string = args[1].id.name;
    const file: string = args[0].filename;
    const alias: TAlias = [
        name,
        args[1].typeAnnotation,
        file,
    ];
    args[3].push(alias);
    const visited: Set<string> = new Set();
    activeParams = extractParamNames(args[1]);
    const can: string = canonical(
        args[1].typeAnnotation,
        args[3],
        visited,
    );
    activeParams = [];
    const entry: TCollected = {
        name,
        file,
        node: args[1],
        canonical: can,
    };
    args[2].push(entry);
};

const makeCollector: TMakeCollector = (
    ...args
) =>
    (node) =>
        collectNode(
            args[2],
            node,
            args[0],
            args[1],
        );

const checkMatch: TCheckMatch = (...args) => {
    let found: boolean = false;
    for (const other of args[1]) {
        if (
            other.name !== args[0].name &&
            other.canonical ===
                args[0].canonical
        ) {
            found = true;
        }
    }
    return found;
};

const reportMatches: TReportMatches = (
    ...args
) => {
    const file: string = args[0].filename;
    for (const entry of args[1]) {
        if (entry.file !== file) {
            continue;
        }
        if (checkMatch(entry, args[1])) {
            args[0].report({
                messageId: "isoType",
                node: entry.node,
            });
        }
    }
};

const exitReport: TExitReport = (...args) =>
    reportMatches(args[2], args[0]);

const makeExit: TMakeExit = (...args) =>
    () =>
        exitReport(args[0], args[1], args[2]);

const ALIAS: string = "TSTypeAliasDeclaration";

const collected: Array<TCollected> = [];
const aliases: TAliases = [];

const clearFile: TClearFile = (...args) => {
    let idx: number = collected.length - 1;
    for (; idx >= 0; idx--) {
        if (collected[idx].file === args[0]) {
            collected.splice(idx, 1);
        }
    }
    let aidx: number = aliases.length - 1;
    for (; aidx >= 0; aidx--) {
        if (aliases[aidx][2] === args[0]) {
            aliases.splice(aidx, 1);
        }
    }
};

const create: TCreate<
    ESLintUtils.RuleModule<"isoType">
> = (context) => {
    clearFile(context.filename);
    const collector: THandler = makeCollector(
        collected,
        aliases,
        context,
    );
    const exit: TProgramHandler = makeExit(
        collected,
        aliases,
        context,
    );
    return {
        [ALIAS]: collector,
        "Program:exit": exit,
    };
};

const META: TMeta<
    ESLintUtils.RuleModule<"isoType">
> = {
    docs: { description: DESC },
    messages: { isoType: MSG },
    schema: [],
    type: "suggestion",
};

const rule: ESLintUtils.RuleModule<"isoType"> =
    Utils.RuleCreator.withoutDocs({
        create,
        meta: META,
    });

export { LINT_META };
export default rule;
