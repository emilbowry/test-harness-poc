import type {
    INativeType,
} from "../../engine/native/native.interfaces.ts";
import type {
    TMaybeNativeType,
} from "../rules/dedupe/dedupe.types.ts";
import type {
    TPeeledMaybeArgs,
} from "../rules/parametric-flow/parametric-flow.types.ts";

type TMaybeTypeOf<TMaybe extends TMaybeNativeType> = [TMaybe];

type TBaseListBatch<TType extends INativeType> = [
    Array<INativeType>,
    TType,
];

type TBaseTypesStep = <TType extends INativeType>(
    ...args: TMaybeTypeOf<TType>
) => TBaseListBatch<TType>;

type TMaybeSigCountStep = (...args: TPeeledMaybeArgs) => number;
export type {
    TBaseListBatch,
    TBaseTypesStep,
    TMaybeSigCountStep,
    TMaybeTypeOf,
};
