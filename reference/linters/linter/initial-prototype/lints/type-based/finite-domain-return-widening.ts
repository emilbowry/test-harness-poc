import type { TSESTree } from "@typescript-eslint/utils";
import type { ESLintUtils } from "@typescript-eslint/utils";
import type { Type } from "typescript";
import type {
    TCardinality,
    TCardForMember,
    TCardFromConstraint,
    TCardFromFlags,
    TCardFromUnion,
    TCheckNode,
    TConstraintProduct,
    TGetAnnotation,
    TGetReturnCard,
    TGetTypeParams,
    THandler,
    TMakeHandler,
    TParserServices,
    TProcessChecked,
    TReduceCard,
    TReportIfWider,
    TShouldReport,
    TSumCards,
} from "./finite-domain-return-widening.types";
import type { TCreate, TLintMeta, TMeta } from "../lints.types";

import { AST_NODE_TYPES, ESLintUtils as Utils } from "@typescript-eslint/utils";
import { TypeFlags } from "typescript";

import { field, lintMetaToMsg } from "../lints";

const LINT_META: TLintMeta = {
    rule: "local/finite-domain-" + "return-widening",
    avoid: field(
        "avoid",
        "Function types whose " +
            "return type is wider " +
            "than the finite input " +
            "domain allows",
    ),
    fix: field(
        "fix",
        "Refine the return type " +
            "to have cardinality at " +
            "most equal to the product " +
            "of input domain " +
            "cardinalities. Use " +
            "conditional types to " +
            "narrow the return",
    ),
    flags: field(
        "flags",
        "A generic function type " +
            "alias where at least one " +
            "type parameter is " +
            "constrained to a finite " +
            "union and the return type " +
            "is provably wider than " +
            "the input domain",
    ),
    philosophy: field(
        "philosophy",
        "Pigeonhole principle: a " +
            "function from a finite " +
            "domain of size n can " +
            "produce at most n " +
            "distinct outputs. The " +
            "return type must reflect " +
            "this bound",
    ),
    pitfalls: field(
        "pitfalls",
        "Only checks type alias " +
            "declarations with " +
            "TSFunctionType body and " +
            "type parameters. Generic " +
            "return types depending on " +
            "type parameters are " +
            "skipped when cardinality " +
            "cannot be determined",
    ),
    related: field(
        "related",
        "require-rest-params-tuple, " + "cardinality-iso-type-" + "families",
    ),
};

const MSG: string = lintMetaToMsg(LINT_META);

const DESC: string =
    "Disallow function type " +
    "return types wider than " +
    "the finite input domain.";

const INFINITE_FLAGS: number =
    TypeFlags.String |
    TypeFlags.Number |
    TypeFlags.BigInt |
    TypeFlags.Object |
    TypeFlags.Any |
    TypeFlags.Unknown;

const UNIT_FLAGS: number =
    TypeFlags.StringLiteral |
    TypeFlags.NumberLiteral |
    TypeFlags.BigIntLiteral |
    TypeFlags.BooleanLiteral |
    TypeFlags.Undefined |
    TypeFlags.Null |
    TypeFlags.UniqueESSymbol |
    TypeFlags.Void;

const cardFromFlags: TCardFromFlags = (...args) =>
    args[0].flags & INFINITE_FLAGS
        ? undefined
        : args[0].flags & UNIT_FLAGS
            ? 1
            : args[0].flags & TypeFlags.Boolean
                ? 2
                : args[0].flags & TypeFlags.Never
                    ? 0
                    : undefined;

const cardForMember: TCardForMember = (...args) => {
    const card: number | undefined = finiteCardinality(args[1]);
    return card !== undefined ? args[0] + card : undefined;
};

const reduceCard: TReduceCard = (...args) =>
    args[0] === undefined ? undefined : cardForMember(args[0], args[1]);

const sumCards: TSumCards = (...args) => {
    let sum: number | undefined = 0;
    for (const member of args[0]) {
        sum = reduceCard(sum, member);
    }
    return sum;
};

const cardFromUnion: TCardFromUnion = (...args) => sumCards(args[0].types);

const cardFromConstraint: TCardFromConstraint = (...args) => {
    const cst: Type | undefined = args[0].getConstraint();
    return cst !== undefined && cst !== args[0]
        ? finiteCardinality(cst)
        : undefined;
};

const finiteCardinality: TCardinality = (...args) => {
    const flagCard: number | undefined = cardFromFlags(args[0]);
    return flagCard !== undefined
        ? flagCard
        : args[0].isUnion()
            ? cardFromUnion(args[0])
            : cardFromConstraint(args[0]);
};

const constraintProduct: TConstraintProduct = (...args) => {
    let product: number = 1;
    let hasFinite: boolean = false;
    for (const param of args[0]) {
        if (param.constraint === undefined) {
            continue;
        }
        const cType: Type = args[1][0].getTypeAtLocation(param.constraint);
        const card: number | undefined = finiteCardinality(cType);
        if (card !== undefined) {
            hasFinite = true;
            product = product * card;
        }
    }
    return hasFinite ? product : undefined;
};

const getAnnotation: TGetAnnotation = (...args) =>
    args[0].typeAnnotation.type === AST_NODE_TYPES.TSFunctionType
        ? args[0].typeAnnotation
        : undefined;

const getTypeParams: TGetTypeParams = (...args) => {
    const params: ReadonlyArray<TSESTree.TSTypeParameter> | undefined =
        args[0].typeParameters?.params;
    return params !== undefined && params.length > 0 ? params : undefined;
};

const getReturnCard: TGetReturnCard = (...args) => {
    const returnAnn: TSESTree.TSTypeAnnotation | undefined = args[1].returnType;
    return returnAnn === undefined
        ? undefined
        : finiteCardinality(
            args[0][0].getTypeAtLocation(returnAnn.typeAnnotation),
        );
};

const shouldReport: TShouldReport = (...args) =>
    args[0] === undefined || args[0] > args[1];

const reportIfWider: TReportIfWider = (...args) => {
    if (shouldReport(getReturnCard(args[1], args[3]), args[4])) {
        args[0].report({
            messageId: "returnWidening",
            node: args[2],
        });
    }
};

const processChecked: TProcessChecked = (...args) => {
    const inputCard: number | undefined = constraintProduct(args[4], args[1]);
    if (inputCard !== undefined) {
        reportIfWider(args[0], args[1], args[2], args[3], inputCard);
    }
};

const checkNode: TCheckNode = (...args) => {
    const ann: TSESTree.TSFunctionType | undefined = getAnnotation(args[2]);
    const typeParams: ReadonlyArray<TSESTree.TSTypeParameter> | undefined =
        ann === undefined ? undefined : getTypeParams(args[2]);
    if (ann !== undefined && typeParams !== undefined) {
        processChecked(args[0], args[1], args[2], ann, typeParams);
    }
};

const makeHandler: TMakeHandler =
    (...args) =>
        (...nodeArgs) =>
            checkNode(args[0], args[1], nodeArgs[0]);

const ALIAS: string = "TSTypeAliasDeclaration";

const create: TCreate<ESLintUtils.RuleModule<"returnWidening">> = (context) => {
    const services: TParserServices = [Utils.getParserServices(context)];
    const handler: THandler = makeHandler(context, services);
    return {
        [ALIAS]: handler,
    };
};

const META: TMeta<ESLintUtils.RuleModule<"returnWidening">> = {
    docs: { description: DESC },
    messages: { returnWidening: MSG },
    schema: [],
    type: "suggestion",
};

const rule: ESLintUtils.RuleModule<"returnWidening"> =
    Utils.RuleCreator.withoutDocs({
        create,
        meta: META,
    });

export { LINT_META };
export default rule;
