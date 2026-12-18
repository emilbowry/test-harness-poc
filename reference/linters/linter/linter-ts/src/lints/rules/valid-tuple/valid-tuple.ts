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
import { childBagOf } from "../refine/refine.ts";
import type { TNativeFileArmStep } from "../totality/totality.types.ts";
import type {
    TEmptyTupleStep,
} from "./valid-tuple.types.ts";
import type {
    TNodeFindingStep,
} from "../dedupe/dedupe.types.ts";

const isEmptyTuple: TNativeIsNodeStep = (...args) => {
    const kids: Array<INativeNode> = childBagOf(args[0])[0];
    const empty: ReturnType<TNativeIsNodeStep> = kids.length === 0;
    return args[0].kind === SyntaxKind.TupleType && empty;
};

const toNamedMemberFinding: TNodeFindingStep<
    "label on a positional product component",
    "drop the label; named products are the mapped form"
> = (...args) => [
    args[0],
    "T6",
    "label on a positional product component",
    "drop the label; named products are the mapped form",
    null,
];

const toEmptyTupleFinding: TEmptyTupleStep = (...args) => [
    args[0],
    "T6",
    "empty tuple is a product of nothing",
    "delete the empty product; a unit marker is a named atom",
    null,
];

const namedMemberArm: TNativeFileArmStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const probe: TNativeIsNodeStep = kindProbe(
        SyntaxKind.NamedTupleMember,
    );
    const hits: Array<INativeNode> = bag.filter(probe);
    const found: TNativeFindingList = hits.map(toNamedMemberFinding);
    return [found, args[1]];
};

const emptyTupleArm: TNativeFileArmStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const hits: Array<INativeNode> = bag.filter(isEmptyTuple);
    const found: TNativeFindingList = hits.map(toEmptyTupleFinding);
    return [found, args[1]];
};

const validTupleLint: TNativeFileArmStep = (...args) => {
    const named: ReturnType<TNativeFileArmStep> = namedMemberArm(
        args[0],
        args[1],
    );
    const empties: ReturnType<TNativeFileArmStep> = emptyTupleArm(
        args[0],
        args[1],
    );
    const merged: TNativeFindingList = named[0].concat(empties[0]);
    return [merged, args[1]];
};
export { validTupleLint };
