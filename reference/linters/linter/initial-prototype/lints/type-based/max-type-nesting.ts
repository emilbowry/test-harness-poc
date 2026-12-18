import type { TSESTree } from "@typescript-eslint/utils";
import type { ESLintUtils } from "@typescript-eslint/utils";
import type {
    TAppendReturn,
    TBuildHandler,
    TCheckNode,
    TChildTypes,
    TCollectParamTypes,
    TConditionalChildren,
    TContainerDepth,
    TFunctionChildren,
    THasOppositeSet,
    TIsConditionalNode,
    TIsContainer,
    TIsContainerRef,
    TIsFunctionNode,
    TIsIntersectionNode,
    TIsMappedNode,
    TIsTupleNode,
    TIsUnionNode,
    TMakeHandler,
    TMappedChildren,
    TMaxChildDepth,
    TParamTypeNode,
    TRefChildren,
    TSetChildren,
    TTupleChildren,
} from "./max-type-nesting.types";
import type { TCreate, TLintMeta, TMeta } from "../lints.types";

import { AST_NODE_TYPES, ESLintUtils as Utils } from "@typescript-eslint/utils";

import { field, lintMetaToMsg } from "../lints";

const LINT_META: TLintMeta = {
    rule: "local/max-type-nesting",
    avoid: field(
        "avoid",
        "Type aliases that nest " +
            "containers more than one " +
            "layer deep. Nested arrays, " +
            "tuples, records, mapped " +
            "types, function types, " +
            "conditionals, or inline " +
            "containers in unions",
    ),
    fix: field(
        "fix",
        "Extract the inner container " +
            "into a named type alias: " +
            "type TInner = Array<T>; " +
            "type TOuter = Array<TInner>",
    ),
    flags: field(
        "flags",
        "A type alias whose body " +
            "nests containers more than " +
            "one layer deep",
    ),
    philosophy: field(
        "philosophy",
        "A nested container is a " +
            "failure to name an " +
            "intermediate concept. " +
            "Every layer of nesting " +
            "is a missed type alias " +
            "and a missing node in " +
            "the transport graph",
    ),
    pitfalls: field(
        "pitfalls",
        "Only checks top-level type " +
            "alias declarations. " +
            "Containers are: Array, " +
            "tuple, Record, mapped, " +
            "function, conditional. " +
            "Unions/intersections add " +
            "depth if they contain " +
            "inline containers",
    ),
    related: field(
        "related",
        "valid-container-type, " + "no-single-field-type",
    ),
};

const MSG: string = lintMetaToMsg(LINT_META);

const DESC: string =
    "Disallow type aliases that " +
    "nest containers more than " +
    "one layer deep.";

const isTupleNode: TIsTupleNode = (...args) =>
    args[0].type === AST_NODE_TYPES.TSTupleType;

const isMappedNode: TIsMappedNode = (...args) =>
    args[0].type === AST_NODE_TYPES.TSMappedType;

const isFunctionNode: TIsFunctionNode = (...args) =>
    args[0].type === AST_NODE_TYPES.TSFunctionType;

const CONTAINER_NAMES: ReadonlySet<string> = new Set([
    "Array",
    "Record",
    "ReadonlyArray",
]);

const isContainerRef: TIsContainerRef = (...args) => {
    const node: TSESTree.TypeNode = args[0];
    return (
        node.type === AST_NODE_TYPES.TSTypeReference &&
        node.typeName.type === AST_NODE_TYPES.Identifier &&
        CONTAINER_NAMES.has(node.typeName.name)
    );
};

const isConditionalNode: TIsConditionalNode = (...args) =>
    args[0].type === AST_NODE_TYPES.TSConditionalType;

const isUnionNode: TIsUnionNode = (...args) =>
    args[0].type === AST_NODE_TYPES.TSUnionType;

const isIntersectionNode: TIsIntersectionNode = (...args) =>
    args[0].type === AST_NODE_TYPES.TSIntersectionType;

const isContainer: TIsContainer = (...args) =>
    isTupleNode(args[0]) ||
    isMappedNode(args[0]) ||
    isFunctionNode(args[0]) ||
    isContainerRef(args[0]) ||
    isConditionalNode(args[0]);

const mappedChildren: TMappedChildren = (...args) => {
    const node: TSESTree.TypeNode = args[0];
    return node.type === AST_NODE_TYPES.TSMappedType && node.typeAnnotation
        ? [node.typeAnnotation]
        : [];
};

const paramTypeNode: TParamTypeNode = (...args) => {
    const param: TSESTree.Parameter = args[0];
    return (param.type === AST_NODE_TYPES.Identifier ||
        param.type === AST_NODE_TYPES.RestElement) &&
        param.typeAnnotation
        ? param.typeAnnotation.typeAnnotation
        : undefined;
};

const collectParamTypes: TCollectParamTypes = (...args) => {
    const parts: Array<TSESTree.TypeNode> = [];
    for (const param of args[0]) {
        const typ: TSESTree.TypeNode | undefined = paramTypeNode(param);
        if (typ) {
            parts.push(typ);
        }
    }
    return parts;
};

const appendReturn: TAppendReturn = (...args) =>
    args[1].returnType
        ? [...args[0], args[1].returnType.typeAnnotation]
        : args[0];

const functionChildren: TFunctionChildren = (...args) => {
    const node: TSESTree.TypeNode = args[0];
    return node.type === AST_NODE_TYPES.TSFunctionType
        ? appendReturn(collectParamTypes(node.params), node)
        : [];
};

const refChildren: TRefChildren = (...args) => {
    const node: TSESTree.TypeNode = args[0];
    return node.type === AST_NODE_TYPES.TSTypeReference && node.typeArguments
        ? node.typeArguments.params
        : [];
};

const tupleChildren: TTupleChildren = (...args) => {
    const node: TSESTree.TypeNode = args[0];
    return node.type === AST_NODE_TYPES.TSTupleType ? node.elementTypes : [];
};

const conditionalChildren: TConditionalChildren = (...args) =>
    args[0].type === AST_NODE_TYPES.TSConditionalType
        ? [args[0].trueType, args[0].falseType]
        : [];

const setChildren: TSetChildren = (...args) =>
    args[0].type === AST_NODE_TYPES.TSUnionType
        ? args[0].types
        : args[0].type === AST_NODE_TYPES.TSIntersectionType
            ? args[0].types
            : [];

const childTypes: TChildTypes = (...args) =>
    isTupleNode(args[0])
        ? tupleChildren(args[0])
        : isMappedNode(args[0])
            ? mappedChildren(args[0])
            : isFunctionNode(args[0])
                ? functionChildren(args[0])
                : isConditionalNode(args[0])
                    ? conditionalChildren(args[0])
                    : refChildren(args[0]);

const maxChildDepth: TMaxChildDepth = (...args) => {
    let max: number = 0;
    for (const child of args[0]) {
        const dep: number = containerDepth(child);
        if (dep > max) {
            max = dep;
        }
    }
    return max;
};

const hasOppositeSet: THasOppositeSet = (...args) => {
    const pUnion: boolean = isUnionNode(args[0]);
    const pInter: boolean =
        isIntersectionNode(args[0]);
    const kids: TTypeNodes =
        setChildren(args[0]);
    let found: boolean = false;
    for (const child of kids) {
        if (
            (pUnion && isIntersectionNode(child)) ||
            (pInter && isUnionNode(child))
        ) {
            found = true;
        }
    }
    return found;
};

const setDepth: TContainerDepth = (...args) => {
    const inner: number = maxChildDepth(
        setChildren(args[0]),
    );
    return inner > 0
        ? 1 + inner
        : hasOppositeSet(args[0])
            ? 2
            : 0;
};

const containerDepth: TContainerDepth = (...args) =>
    isContainer(args[0])
        ? 1 + maxChildDepth(childTypes(args[0]))
        : isUnionNode(args[0]) || isIntersectionNode(args[0])
            ? setDepth(args[0])
            : 0;

const MAX_DEPTH: number = 1;

const checkNode: TCheckNode = (...args) => {
    const ann: TSESTree.TSTypeAliasDeclaration["typeAnnotation"] =
        args[1].typeAnnotation;
    const depth: number = containerDepth(ann);
    if (depth > MAX_DEPTH) {
        args[0].report({
            messageId: "nestedContainer",
            node: args[1],
        });
    }
};

const buildHandler: TBuildHandler = (...args) => args[0](args[1], args[2]);

const makeHandler: TMakeHandler =
    (...args) =>
        (...rest) =>
            buildHandler(args[0], args[1], rest[0]);

const ALIAS: string = "TSTypeAliasDeclaration";

const create: TCreate<ESLintUtils.RuleModule<"nestedContainer">> = (
    context,
) => ({
    [ALIAS]: makeHandler(checkNode, context),
});

const META: TMeta<ESLintUtils.RuleModule<"nestedContainer">> = {
    docs: { description: DESC },
    messages: { nestedContainer: MSG },
    schema: [],
    type: "suggestion",
};

const rule: ESLintUtils.RuleModule<"nestedContainer"> =
    Utils.RuleCreator.withoutDocs({
        create,
        meta: META,
    });

export { LINT_META };
export default rule;
