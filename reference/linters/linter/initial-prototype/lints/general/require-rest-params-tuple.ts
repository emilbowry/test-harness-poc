import type {
    TCheckNode,
    TCheckRuntimeNode,
    THasTypeAnnotation,
    TIsValidSignature,
    TIsTupleRef,
    TMakeRuntimeHandler,
    TMakeTypeHandler,
    TRule,
    TRuntimeFunctionNode,
    TTypeFunctionNode,
} from "./require-rest-params-tuple.types";

import type {
    TCreate,
    TLintMeta,
    TMeta,
} from "../type-based/type-based.types";

import {
    field,
    lintMetaToMsg,
} from "../type-based/type-based.types";

import {
    AST_NODE_TYPES,
    ESLintUtils,
} from "@typescript-eslint/utils";

const LINT_META: TLintMeta = {
    rule: "local/require-rest-params-tuple",
    avoid: field(
        "avoid",
        "Inline positional parameters " +
            "in function signatures. Named " +
            "individual params like " +
            "(a: A, b: B)",
    ),
    fix: field(
        "fix",
        "Wrap parameters in a named " +
            "tuple type and spread: " +
            "type TArgs = [a: A, b: B]; " +
            "type TFn = (...args: TArgs)" +
            " => R",
    ),
    flags: field(
        "flags",
        "Function signature with " +
            "positional parameters instead " +
            "of rest-params tuple",
    ),
    philosophy: field(
        "philosophy",
        "Every function is an arrow " +
            "A -> B between named types. " +
            "Rest-params tuple makes the " +
            "input a single named product, " +
            "enabling mechanical comparison " +
            "and transport graph edges",
    ),
    pitfalls: field(
        "pitfalls",
        "Zero-param signatures () => R " +
            "are valid and not flagged. " +
            "Runtime functions with a type " +
            "annotation on the variable " +
            "declarator are skipped. " +
            "Extracting structurally " +
            "identical tuples for different " +
            "functions triggers no-duplicate" +
            "-type-structure — share one " +
            "tuple when param signatures " +
            "match. Inline tuples are " +
            "TSTupleType not TSTypeReference" +
            " — rule rejects them, must " +
            "extract to named type alias. " +
            "Type predicates (node is T) " +
            "incompatible — no named param " +
            "in rest-params form. Delete " +
            "predicate, inline discriminant " +
            "check instead. .bind() typing " +
            "unreliable with rest-params " +
            "tuples — TS may infer any[]. " +
            "Use IIFE thunk instead. " +
            "Single-element tuples are safe" +
            " from no-single-field-type — " +
            "that rule only checks " +
            "TSTypeLiteral not TSTupleType",
    ),
    related: field(
        "related",
        "require-extracted-types, " +
            "transport-graph, " +
            "valid-generics, " +
            "no-duplicate-type-structure, " +
            "no-single-field-type, " +
            "enforce-record-type",
    ),
};

const MSG: string = lintMetaToMsg(LINT_META);

const DESC: string =
    "Require all function signatures " +
    "to use rest-params tuple form " +
    "with a named tuple type.";

const hasTypeAnnotation: THasTypeAnnotation = (node) =>
    (node.parent.type === AST_NODE_TYPES.VariableDeclarator &&
        node.parent.id.typeAnnotation !== undefined) ||
    node.parent.type === AST_NODE_TYPES.CallExpression ||
    node.parent.type === AST_NODE_TYPES.ArrowFunctionExpression ||
    node.parent.type === AST_NODE_TYPES.ReturnStatement;

const isValidSignature: TIsValidSignature = (node) =>
    node.params.length === 0 ||
    (node.params.length === 1 &&
        node.params[0].type ===
            AST_NODE_TYPES.RestElement &&
        node.params[0].typeAnnotation
            ?.typeAnnotation.type ===
            AST_NODE_TYPES.TSTypeReference);

const isTupleRef: TIsTupleRef = (...args) => {
    const param: typeof args[1]["params"][0] =
        args[1].params[0];
    if (
        param.type !==
            AST_NODE_TYPES.RestElement ||
        !param.typeAnnotation
    ) {
        return true;
    }
    const ann: typeof param.typeAnnotation
        .typeAnnotation =
        param.typeAnnotation.typeAnnotation;
    if (
        ann.type !==
        AST_NODE_TYPES.TSTypeReference
    ) {
        return true;
    }
    const services: ReturnType<
        typeof ESLintUtils.getParserServices
    > = ESLintUtils.getParserServices(args[0]);
    const checker: ReturnType<
        typeof services.program.getTypeChecker
    > = services.program.getTypeChecker();
    const tsNode: ReturnType<
        typeof services.esTreeNodeToTSNodeMap.get
    > = services.esTreeNodeToTSNodeMap.get(ann);
    const tsType: ReturnType<
        typeof checker.getTypeAtLocation
    > = checker.getTypeAtLocation(tsNode);
    return checker.isTupleType(tsType);
};

const checkNode: TCheckNode = (...[context, node]) =>
    !isValidSignature(node) ||
    (node.params.length === 1 &&
        !isTupleRef(context, node))
        ? context.report({
            messageId: "nonTupleParams",
            node,
        })
        : undefined;

const checkRuntimeNode: TCheckRuntimeNode = (
    ...[context, node]
) =>
    hasTypeAnnotation(node) ||
    (!isValidSignature(node)
        ? false
        : node.params.length === 0 ||
          isTupleRef(context, node))
        ? undefined
        : context.report({
            messageId: "nonTupleParams",
            node,
        });

const ARROW: string = "ArrowFunctionExpression";
const FUNC_DECL: string = "FunctionDeclaration";
const FUNC_EXPR: string = "FunctionExpression";
const TS_CALL_SIG: string = "TSCallSignatureDeclaration";
const TS_FUNC_TYPE: string = "TSFunctionType";

const makeTypeHandler: TMakeTypeHandler =
    (context) => (node: TTypeFunctionNode) =>
        checkNode(context, node);

const makeRuntimeHandler: TMakeRuntimeHandler =
    (context) => (node: TRuntimeFunctionNode) =>
        checkRuntimeNode(context, node);

const create: TCreate<TRule> = (context) => ({
    [ARROW]: makeRuntimeHandler(context),
    [FUNC_DECL]: makeRuntimeHandler(context),
    [FUNC_EXPR]: makeRuntimeHandler(context),
    [TS_CALL_SIG]: makeTypeHandler(context),
    [TS_FUNC_TYPE]: makeTypeHandler(context),
});

const META: TMeta<TRule> = {
    docs: { description: DESC },
    messages: { nonTupleParams: MSG },
    schema: [],
    type: "suggestion",
};

const rule: TRule = ESLintUtils.RuleCreator.withoutDocs({
    create,
    meta: META,
});

export { LINT_META };
export default rule;
