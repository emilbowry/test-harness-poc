import type {
    INativeProject,
    INativeSourceFile,
} from "../native/native.interfaces.ts";
import type {
    TDedupeBatch,
    TDedupeFacts,
    TProjectOf,
} from "../../lints/rules/dedupe/dedupe.types.ts";
import type {
    TDomainFact,
    TMappedPiFacts,
} from "../../lints/rules/valid-mapped-pi/valid-mapped-pi.types.ts";
import type {
    TUnifyFacts,
} from "../../lints/rules/unify/unify.types.ts";
import type {
    TRefineFact,
} from "../../lints/rules/refine/refine.types.ts";
import type {
    TFlowFact,
} from "../../lints/rules/parametric-flow/parametric-flow.types.ts";
import type {
    TRelevantFact,
} from "../../lints/rules/relevant-type-params/relevant-type-params.types.ts";
import type {
    TConstFact,
} from "../../lints/rules/consts-in-const-files/consts-in-const-files.types.ts";
import type {
    TOverloadFact,
} from "../../lints/rules/no-overloads/no-overloads.types.ts";
import type {
    TFnFact,
} from "../../lints/rules/valid-fn-type/valid-fn-type.types.ts";
import type {
    TLiteralFacts,
} from "../../lints/rules/defined-literals/defined-literals.types.ts";

type TProjectFacts = [
    Array<TDomainFact>,
    Array<TDomainFact>,
    Array<TConstFact>,
    Array<TDomainFact>,
    Array<TDomainFact>,
    Array<TDomainFact>,
    Array<TDomainFact>,
    Array<TFnFact>,
    TMappedPiFacts,
    TLiteralFacts,
    Array<TFlowFact>,
    Array<TRelevantFact>,
    Array<TOverloadFact>,
    Array<TDomainFact>,
    Array<TDomainFact>,
    TDedupeFacts,
    TUnifyFacts,
    Array<TRefineFact>,
];

type TFactsBatchOf<TProject extends INativeProject> = [
    TProjectFacts,
    TProject,
];

type TFactsStep = <TProject extends INativeProject>(
    ...args: TProjectOf<TProject>
) => TFactsBatchOf<TProject>;

type THomePath = INativeSourceFile["fileName"];

type TFileArmArgs<TPath extends string> = [
    TProjectFacts,
    INativeSourceFile,
    TPath,
];

type TFileArmStep = <TPath extends string>(
    ...args: TFileArmArgs<TPath>
) => TDedupeBatch<TPath>;

export type {
    TFactsBatchOf,
    THomePath,
    TFactsStep,
    TFileArmArgs,
    TFileArmStep,
    TProjectFacts,
};
