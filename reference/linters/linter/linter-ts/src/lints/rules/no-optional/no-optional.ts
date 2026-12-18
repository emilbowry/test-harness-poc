import { SyntaxKind } from "typescript7/unstable/ast";
import type {
    INativeNode,
} from "../../../engine/native/native.interfaces.ts";
import { kindProbe } from "../../../engine/native/native.ts";
import { nodesUnder } from "../dedupe/dedupe.ts";
import type { TNativeFindingList } from "../dedupe/dedupe.types.ts";
import type {
    TNativeIsNodeStep,
} from "../../../engine/native/native.types.ts";
import {
    heldParentOf,
    kindHeldFor,
} from "../parametric-flow/parametric-flow.ts";
import type {
    THeldParentStep,
} from "../parametric-flow/parametric-flow.types.ts";
import type {
    TMaybeNodeProbeStep,
} from "../valid-mapped-pi/valid-mapped-pi.types.ts";
import type { TNativeFileArmStep } from "../totality/totality.types.ts";
import type { TMemberStep } from "./no-optional.types.ts";

const onProductField: TNativeIsNodeStep = (...args) => {
    const held: ReturnType<THeldParentStep> = heldParentOf(args[0]);
    const probe: TMaybeNodeProbeStep = kindHeldFor(
        SyntaxKind.PropertySignature,
    );
    return probe(held[0]);
};

const toMemberFinding: TMemberStep = (...args) => [
    args[0],
    "F-T",
    "optional member modifier on a product field",
    "make the field total; model absence as a named union case",
    null,
];

const noOptionalLint: TNativeFileArmStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const qProbe: TNativeIsNodeStep = kindProbe(SyntaxKind.QuestionToken);
    const marks: Array<INativeNode> = bag.filter(qProbe);
    const hits: Array<INativeNode> = marks.filter(onProductField);
    const found: TNativeFindingList = hits.map(toMemberFinding);
    return [found, args[1]];
};
export { noOptionalLint };
