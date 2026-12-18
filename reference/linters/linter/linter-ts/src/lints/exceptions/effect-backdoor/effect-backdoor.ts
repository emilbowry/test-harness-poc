import { SyntaxKind } from "typescript7/unstable/ast";
import { TypeFlags } from "typescript7/unstable/sync";
import type {
    INativeNode,
    INativeType,
} from "../../../engine/native/native.interfaces.ts";
import {
    kindProbe,
    mutuallyAssignable,
} from "../../../engine/native/native.ts";
import type {
    TNativeIsNodeStep,
    TTypePairStep,
} from "../../../engine/native/native.types.ts";
import type {
    TMaybeSymbol,
    TMaybeSymbolProbeStep,
} from "../../rules/types-in-type-files/types-in-type-files.types.ts";
import type {
    TFetchedTypes,
    TFlagMaskStep,
    TFormalPairStep,
    TNodeBagStep,
    TSpanSiblingStage,
    TMaybeTypeProbeStep,
    TTypeProbeStep,
} from "../../rules/dedupe/dedupe.types.ts";
import {
    ancestorsFrom,
    andPairOf,
    callSigsOf,
    heldParentOf,
    heldReturnOf,
    orPairOf,
} from "../../rules/parametric-flow/parametric-flow.ts";
import type {
    TCallSigsStep,
    THeldParentStep,
    THeldReturnStep,
    TPeeledTypeStep,
    TSigFloorStage,
    TSigProbeStep,
} from "../../rules/parametric-flow/parametric-flow.types.ts";
import {
    childBagOf,
    drainBagNodes,
    growNodes,
} from "../../rules/refine/refine.ts";
import type {
    TCssNodeStage,
    TCssTypeStage,
} from "../../rules/styles-in-style-files/styles-in-style-files.types.ts";
import type {
    TTreeHeldStep,
} from "../../rules/valid-mapped-pi/valid-mapped-pi.types.ts";
import type {
    TBoundStep,
    TRefTypesStep,
} from "../../rules/valid-fn-type/valid-fn-type.types.ts";
import type {
    TContextProbeStep,
} from "../../rules/defined-literals/defined-literals.types.ts";
import type {
    TCtxNodeTypeStep,
    TCtxPairSigStage,
} from "./effect-backdoor.types.ts";
import type {
    TStagedCtxStage,
} from "../../rules/staged-arrow/staged-arrow.types.ts";
import type {
    TIndexProbeStage,
} from "./effect-backdoor.types.ts";
import type {
    TCoverPairStage,
} from "../../rules/valid-union/valid-union.types.ts";

const voidMaskOf: TFlagMaskStep = (...args) =>
    args[0].flags & TypeFlags.Void;

const isVoidType: TTypeProbeStep = (...args) => {
    const mask: ReturnType<TFlagMaskStep> = voidMaskOf(args[0]);
    return mask !== 0;
};

const isVoidMaybe: TMaybeTypeProbeStep = (...args) =>
    args[0] !== null && isVoidType(args[0]);

const isPromiseSymbol: TMaybeSymbolProbeStep = (...args) =>
    args[0] !== null && args[0].name === "Promise";

const isPromiseType: TTypeProbeStep = (...args) => {
    const held: TMaybeSymbol = args[0].getSymbol() ?? null;
    return isPromiseSymbol(held);
};

const isPromiseMaybe: TMaybeTypeProbeStep = (...args) =>
    args[0] !== null && isPromiseType(args[0]);

const isWireHeadMaybe: TMaybeTypeProbeStep = (...args) =>
    isVoidMaybe(args[0]) || isPromiseMaybe(args[0]);

const sigIsNullary: TSigProbeStep = (...args) =>
    args[0].getParameters().length === 0;

const sigIsNullaryVoidFor: TSigFloorStage = (...args) =>
    (...sig) => {
        const held: ReturnType<THeldReturnStep> = heldReturnOf(
            args[0],
            sig[0],
        );
        const empty: ReturnType<TMaybeTypeProbeStep> = isWireHeadMaybe(
            held[0],
        );
        const nullary: ReturnType<TSigProbeStep> = sigIsNullary(sig[0]);
        return andPairOf(nullary, empty);
    };

const isNullaryTypeFor: TCssTypeStage = (...args) =>
    (...held) => {
        const sigs: ReturnType<TCallSigsStep> = callSigsOf(
            args[0],
            held[0],
        );
        return sigs[0].some(sigIsNullary);
    };

const isVoidNullaryTypeFor: TCssTypeStage = (...args) =>
    (...held) => {
        const sigs: ReturnType<TCallSigsStep> = callSigsOf(
            args[0],
            held[0],
        );
        const probe: TSigProbeStep = sigIsNullaryVoidFor(args[0]);
        return sigs[0].some(probe);
    };

const tupleMembersOf: TRefTypesStep = (...args) => {
    const got: Array<INativeType> = args[1].isTypeReference()
        ? args[0].getTypeArguments(args[1]).slice()
        : [];
    return [got, args[1]];
};

const isPairArity: TPeeledTypeStep = (...args) => {
    const members: ReturnType<TRefTypesStep> = tupleMembersOf(
        args[0],
        args[1],
    );
    const tupled: ReturnType<TTypeProbeStep> = args[0]
        .isTupleType(args[1]);
    const paired: ReturnType<TTypeProbeStep> = members[0].length === 2;
    return andPairOf(tupled, paired);
};

const headTypesOf: TRefTypesStep = (...args) => {
    const members: ReturnType<TRefTypesStep> = tupleMembersOf(
        args[0],
        args[1],
    );
    return [members[0].slice(0, 1), args[1]];
};

const hasVoidHead: TPeeledTypeStep = (...args) => {
    const heads: ReturnType<TRefTypesStep> = headTypesOf(args[0], args[1]);
    const probe: TTypeProbeStep = isVoidNullaryTypeFor(args[0]);
    return heads[0].some(probe);
};

const hasNullaryHead: TPeeledTypeStep = (...args) => {
    const heads: ReturnType<TRefTypesStep> = headTypesOf(args[0], args[1]);
    const probe: TTypeProbeStep = isNullaryTypeFor(args[0]);
    return heads[0].some(probe);
};

const isNullaryHeadedPair: TPeeledTypeStep = (...args) => {
    const paired: ReturnType<TPeeledTypeStep> = isPairArity(
        args[0],
        args[1],
    );
    const headed: ReturnType<TPeeledTypeStep> = hasNullaryHead(
        args[0],
        args[1],
    );
    return andPairOf(paired, headed);
};

const isVoidHeadedPair: TPeeledTypeStep = (...args) => {
    const paired: ReturnType<TPeeledTypeStep> = isPairArity(
        args[0],
        args[1],
    );
    const headed: ReturnType<TPeeledTypeStep> = hasVoidHead(
        args[0],
        args[1],
    );
    return andPairOf(paired, headed);
};

const sameAsFor: TCoverPairStage = (...args) =>
    (...held) => {
        const probe: TTypePairStep = mutuallyAssignable(args[0]);
        return args[1] !== null && probe(held[0], args[1]);
    };

const secondMatchesFor: TCoverPairStage = (...args) =>
    (...held) => {
        const members: ReturnType<TRefTypesStep> = tupleMembersOf(
            args[0],
            held[0],
        );
        const same: TTypeProbeStep = sameAsFor(args[0], args[1]);
        return members[0].slice(1, 2).some(same);
    };

const isIdentityPairFor: TCoverPairStage = (...args) =>
    (...held) => {
        const paired: ReturnType<TPeeledTypeStep> = isPairArity(
            args[0],
            held[0],
        );
        const matches: TTypeProbeStep = secondMatchesFor(args[0], args[1]);
        const same: ReturnType<TTypeProbeStep> = matches(held[0]);
        return andPairOf(paired, same);
    };

const isEffectPairFor: TCoverPairStage = (...args) =>
    (...held) => {
        const headed: ReturnType<TPeeledTypeStep> = isVoidHeadedPair(
            args[0],
            held[0],
        );
        const identity: TTypeProbeStep = isIdentityPairFor(
            args[0],
            args[1],
        );
        const same: ReturnType<TTypeProbeStep> = identity(held[0]);
        return andPairOf(headed, same);
    };

const isLiftedPairFor: TCoverPairStage = (...args) =>
    (...held) => {
        const headed: ReturnType<TPeeledTypeStep> = isNullaryHeadedPair(
            args[0],
            held[0],
        );
        const identity: TTypeProbeStep = isIdentityPairFor(
            args[0],
            args[1],
        );
        const same: ReturnType<TTypeProbeStep> = identity(held[0]);
        return andPairOf(headed, same);
    };

const isArrowKind: TNativeIsNodeStep = kindProbe(SyntaxKind.ArrowFunction);

const isCallKind: TNativeIsNodeStep = kindProbe(SyntaxKind.CallExpression);

const isElemAccessKind: TNativeIsNodeStep = kindProbe(
    SyntaxKind.ElementAccessExpression,
);

const isFunctionExpressionKind: TNativeIsNodeStep = kindProbe(
    SyntaxKind.FunctionExpression,
);

const isArrayLiteralKind: TNativeIsNodeStep = kindProbe(
    SyntaxKind.ArrayLiteralExpression,
);

const isFunctionTypeKind: TNativeIsNodeStep = kindProbe(
    SyntaxKind.FunctionType,
);

const isTypeReferenceKind: TNativeIsNodeStep = kindProbe(
    SyntaxKind.TypeReference,
);

const isPairArray: TNativeIsNodeStep = (...args) => {
    const kids: Array<INativeNode> = childBagOf(args[0])[0];
    const listed: ReturnType<TNativeIsNodeStep> = isArrayLiteralKind(
        args[0],
    );
    const paired: ReturnType<TNativeIsNodeStep> = kids.length === 2;
    return andPairOf(listed, paired);
};

const isSameNode: TSpanSiblingStage = (...args) =>
    (...inner) => inner[0] === args[0];

const isHeadChild: TNativeIsNodeStep = (...args) => {
    const ups: Array<INativeNode> = parentNodesOf(args[0])[0];
    const kids: Array<INativeNode> = ups
        .map(childBagOf)
        .flatMap(drainBagNodes);
    const isThis: TNativeIsNodeStep = isSameNode(args[0]);
    return kids.slice(0, 1).some(isThis);
};

const isPairHead: TNativeIsNodeStep = (...args) => {
    const ups: Array<INativeNode> = parentNodesOf(args[0])[0];
    const listed: ReturnType<TNativeIsNodeStep> = ups.some(isPairArray);
    const headed: ReturnType<TNativeIsNodeStep> = isHeadChild(args[0]);
    return andPairOf(listed, headed);
};

const isPairHeadFn: TNativeIsNodeStep = (...args) => {
    const fn: ReturnType<TNativeIsNodeStep> = isFunctionExpressionKind(
        args[0],
    );
    const headed: ReturnType<TNativeIsNodeStep> = isPairHead(args[0]);
    return andPairOf(fn, headed);
};
const heldTypeAt: TBoundStep = (...args) => {
    const got: TFetchedTypes = args[0].getTypeAtLocation([args[1]]);
    return [got[0] ?? null, args[1]];
};

const paramsUnder: TNodeBagStep = (...args) => {
    const kids: Array<INativeNode> = childBagOf(args[0])[0];
    const probe: TNativeIsNodeStep = kindProbe(SyntaxKind.Parameter);
    return [kids.filter(probe), args[0]];
};

const sigPairsEffectFor: TCtxPairSigStage = (...args) =>
    (...sig) => {
        const held: ReturnType<THeldReturnStep> = heldReturnOf(
            args[0],
            sig[0],
        );
        const probe: TTypeProbeStep = isEffectPairFor(args[0], args[1]);
        return held[0] !== null && probe(held[0]);
    };

const sigPairsLiftedFor: TCtxPairSigStage = (...args) =>
    (...sig) => {
        const held: ReturnType<THeldReturnStep> = heldReturnOf(
            args[0],
            sig[0],
        );
        const probe: TTypeProbeStep = isLiftedPairFor(args[0], args[1]);
        return held[0] !== null && probe(held[0]);
    };

const sigsPairEffect: TFormalPairStep = (...args) => {
    const sigs: ReturnType<TCallSigsStep> = callSigsOf(args[0], args[1]);
    const probe: TSigProbeStep = sigPairsEffectFor(args[0], args[2]);
    return sigs[0].some(probe);
};

const sigsPairLifted: TFormalPairStep = (...args) => {
    const sigs: ReturnType<TCallSigsStep> = callSigsOf(args[0], args[1]);
    const probe: TSigProbeStep = sigPairsLiftedFor(args[0], args[2]);
    return sigs[0].some(probe);
};

const nodeSigsPairEffect: TCtxNodeTypeStep = (...args) => {
    const held: ReturnType<TBoundStep> = heldTypeAt(args[0], args[1]);
    return held[0] !== null && sigsPairEffect(args[0], held[0], args[2]);
};

const nodeSigsPairLifted: TCtxNodeTypeStep = (...args) => {
    const held: ReturnType<TBoundStep> = heldTypeAt(args[0], args[1]);
    return held[0] !== null && sigsPairLifted(args[0], held[0], args[2]);
};

const paramPairsEffectFor: TStagedCtxStage = (...args) =>
    (...param) => {
        const held: ReturnType<TBoundStep> = heldTypeAt(args[0], param[0]);
        return held[0] !== null &&
            nodeSigsPairEffect(args[0], args[1], held[0]);
    };

const paramPairsLiftedFor: TStagedCtxStage = (...args) =>
    (...param) => {
        const held: ReturnType<TBoundStep> = heldTypeAt(args[0], param[0]);
        return held[0] !== null &&
            nodeSigsPairLifted(args[0], args[1], held[0]);
    };

const arrowReturnsEffect: TContextProbeStep = (...args) => {
    const params: ReturnType<TNodeBagStep> = paramsUnder(args[1]);
    const probe: TNativeIsNodeStep = paramPairsEffectFor(args[0], args[1]);
    return params[0].some(probe);
};

const arrowReturnsLifted: TContextProbeStep = (...args) => {
    const params: ReturnType<TNodeBagStep> = paramsUnder(args[1]);
    const probe: TNativeIsNodeStep = paramPairsLiftedFor(args[0], args[1]);
    return params[0].some(probe);
};
const isBaseEffectArrow: TContextProbeStep = (...args) => {
    const arrow: ReturnType<TNativeIsNodeStep> = isArrowKind(args[1]);
    const carried: ReturnType<TContextProbeStep> = arrowReturnsEffect(
        args[0],
        args[1],
    );
    return andPairOf(arrow, carried);
};

const isLiftedArrow: TContextProbeStep = (...args) => {
    const arrow: ReturnType<TNativeIsNodeStep> = isArrowKind(args[1]);
    const carried: ReturnType<TContextProbeStep> = arrowReturnsLifted(
        args[0],
        args[1],
    );
    return andPairOf(arrow, carried);
};

const parentNodesOf: TNodeBagStep = (...args) => {
    const up: ReturnType<THeldParentStep> = heldParentOf(args[0]);
    return [growNodes([], up[0]), args[0]];
};

const grandNodesOf: TNodeBagStep = (...args) => {
    const ups: Array<INativeNode> = parentNodesOf(args[0])[0];
    const grands: Array<INativeNode> = ups
        .map(parentNodesOf)
        .flatMap(drainBagNodes);
    return [grands, args[0]];
};

const baseEffectArrowFor: TCssNodeStage = (...args) =>
    (...node) => isBaseEffectArrow(args[0], node[0]);

const liftedArrowFor: TCssNodeStage = (...args) =>
    (...node) => isLiftedArrow(args[0], node[0]);

const isBaseEffectAction: TContextProbeStep = (...args) => {
    const grands: Array<INativeNode> = grandNodesOf(args[1])[0];
    const probe: TNativeIsNodeStep = baseEffectArrowFor(args[0]);
    return isPairHeadFn(args[1]) && grands.some(probe);
};

const isLiftedEffectAction: TContextProbeStep = (...args) => {
    const grands: Array<INativeNode> = grandNodesOf(args[1])[0];
    const probe: TNativeIsNodeStep = liftedArrowFor(args[0]);
    return isPairHeadFn(args[1]) && grands.some(probe);
};

const isSanctionedEffectAction: TContextProbeStep = (...args) => {
    const base: ReturnType<TContextProbeStep> = isBaseEffectAction(
        args[0],
        args[1],
    );
    const lifted: ReturnType<TContextProbeStep> = isLiftedEffectAction(
        args[0],
        args[1],
    );
    return orPairOf(base, lifted);
};

const hasFunctionTypeAncestor: TNativeIsNodeStep = (...args) => {
    const up: ReturnType<THeldParentStep> = heldParentOf(args[0]);
    const climbed: ReturnType<TTreeHeldStep> = ancestorsFrom(up[0]);
    return climbed[0].some(isFunctionTypeKind);
};

const isDomainCandidate: TNativeIsNodeStep = (...args) => {
    const named: ReturnType<TNativeIsNodeStep> = isTypeReferenceKind(
        args[0],
    );
    const held: ReturnType<TNativeIsNodeStep> = hasFunctionTypeAncestor(
        args[0],
    );
    return andPairOf(named, held);
};

const enclosingFnTypesOf: TNodeBagStep = (...args) => {
    const up: ReturnType<THeldParentStep> = heldParentOf(args[0]);
    const climbed: ReturnType<TTreeHeldStep> = ancestorsFrom(up[0]);
    const held: Array<INativeNode> = climbed[0].filter(isFunctionTypeKind);
    return [held.slice(0, 1), args[0]];
};

const fnTypePairsEffectFor: TStagedCtxStage = (...args) =>
    (...node) => {
        const held: ReturnType<TBoundStep> = heldTypeAt(args[0], args[1]);
        return held[0] !== null &&
            nodeSigsPairEffect(args[0], node[0], held[0]);
    };

const domainReturnsEffect: TContextProbeStep = (...args) => {
    const fnTypes: ReturnType<TNodeBagStep> = enclosingFnTypesOf(args[1]);
    const probe: TNativeIsNodeStep = fnTypePairsEffectFor(
        args[0],
        args[1],
    );
    return fnTypes[0].some(probe);
};

const isSanctionedEffectDomain: TContextProbeStep = (...args) => {
    const named: ReturnType<TNativeIsNodeStep> = isDomainCandidate(args[1]);
    const carried: ReturnType<TContextProbeStep> = domainReturnsEffect(
        args[0],
        args[1],
    );
    return andPairOf(named, carried);
};

const isSanctionedEffect: TContextProbeStep = (...args) => {
    const action: ReturnType<TContextProbeStep> = isSanctionedEffectAction(
        args[0],
        args[1],
    );
    const domain: ReturnType<TContextProbeStep> = isSanctionedEffectDomain(
        args[0],
        args[1],
    );
    return orPairOf(action, domain);
};

const hasTextOf: TIndexProbeStage = (...args) =>
    (...node) => node[0].getText() === args[0];

const isAccessAt: TIndexProbeStage = (...args) =>
    (...node) => {
        const kids: Array<INativeNode> = childBagOf(node[0])[0];
        const same: TNativeIsNodeStep = hasTextOf(args[0]);
        const indexed: ReturnType<TNativeIsNodeStep> = kids.slice(-1)
            .some(same);
        const accessed: ReturnType<TNativeIsNodeStep> = isElemAccessKind(
            node[0],
        );
        return andPairOf(accessed, indexed);
    };

const isAccessZero: TNativeIsNodeStep = isAccessAt("0");

const isAccessOne: TNativeIsNodeStep = isAccessAt("1");

const isAccessTwo: TNativeIsNodeStep = isAccessAt("2");

const calleeOf: TNodeBagStep = (...args) => {
    const kids: Array<INativeNode> = childBagOf(args[0])[0];
    return [kids.slice(0, 1), args[0]];
};

const callArgsOf: TNodeBagStep = (...args) => {
    const kids: Array<INativeNode> = childBagOf(args[0])[0];
    return [kids.slice(1), args[0]];
};

const calleeIsAccessOne: TNativeIsNodeStep = (...args) => {
    const callee: ReturnType<TNodeBagStep> = calleeOf(args[0]);
    return callee[0].some(isAccessOne);
};

const calleeIsAccessZero: TNativeIsNodeStep = (...args) => {
    const callee: ReturnType<TNodeBagStep> = calleeOf(args[0]);
    return callee[0].some(isAccessZero);
};

const soleArgIsAccessTwo: TNativeIsNodeStep = (...args) => {
    const held: ReturnType<TNodeBagStep> = callArgsOf(args[0]);
    const sole: ReturnType<TNativeIsNodeStep> = held[0].length === 1;
    const indexed: ReturnType<TNativeIsNodeStep> = held[0]
        .some(isAccessTwo);
    return andPairOf(sole, indexed);
};

const updaterApplyParts: TNativeIsNodeStep = (...args) => {
    const callee: ReturnType<TNativeIsNodeStep> = calleeIsAccessOne(
        args[0],
    );
    const sole: ReturnType<TNativeIsNodeStep> = soleArgIsAccessTwo(args[0]);
    return andPairOf(callee, sole);
};

const isUpdaterApply: TNativeIsNodeStep = (...args) => {
    const called: ReturnType<TNativeIsNodeStep> = isCallKind(args[0]);
    const parts: ReturnType<TNativeIsNodeStep> = updaterApplyParts(args[0]);
    return andPairOf(called, parts);
};

const parentIsDispatch: TNativeIsNodeStep = (...args) => {
    const ups: Array<INativeNode> = parentNodesOf(args[0])[0];
    const called: ReturnType<TNativeIsNodeStep> = ups.some(isCallKind);
    const callee: ReturnType<TNativeIsNodeStep> = ups
        .some(calleeIsAccessZero);
    return andPairOf(called, callee);
};

const sanctionedActionFor: TCssNodeStage = (...args) =>
    (...node) => isSanctionedEffectAction(args[0], node[0]);

const isInSanctionedAction: TContextProbeStep = (...args) => {
    const up: ReturnType<THeldParentStep> = heldParentOf(args[1]);
    const climbed: ReturnType<TTreeHeldStep> = ancestorsFrom(up[0]);
    const probe: TNativeIsNodeStep = sanctionedActionFor(args[0]);
    return climbed[0].some(probe);
};

const isDispatchedUpdaterApply: TNativeIsNodeStep = (...args) => {
    const applied: ReturnType<TNativeIsNodeStep> = isUpdaterApply(args[0]);
    const dispatched: ReturnType<TNativeIsNodeStep> = parentIsDispatch(
        args[0],
    );
    return andPairOf(applied, dispatched);
};

const isSuppressibleNestedCall: TContextProbeStep = (...args) => {
    const held: ReturnType<TNativeIsNodeStep> = isDispatchedUpdaterApply(
        args[1],
    );
    const inside: ReturnType<TContextProbeStep> = isInSanctionedAction(
        args[0],
        args[1],
    );
    return andPairOf(held, inside);
};
export { isSanctionedEffect, isSuppressibleNestedCall };
