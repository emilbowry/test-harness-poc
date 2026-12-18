import type {
    INativeNode,
    INativeSourceFile,
} from "../../../engine/native/native.interfaces.ts";
import type {
    TNativeIsNodeStep,
    TNativeNodeArg,
} from "../../../engine/native/native.types.ts";
import type { IAliasDecl } from "../dedupe/dedupe.interfaces.ts";
import type {
    TAliasOf,
    TDedupeBatch,
    TNativeFinding,
    TTextListArg,
} from "../dedupe/dedupe.types.ts";

type THeadTextsBatch<TNode extends INativeNode> = [Array<string>, TNode];

type THeadDrainPair<TList extends Array<string>> = [TList, INativeNode];

type THeadDrainArg<TList extends Array<string>> = [THeadDrainPair<TList>];

type TNativeLocatedArgs<TPath extends string> = [INativeSourceFile, TPath];

type TNonConsumingFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "recursive step never consumes tuple structure",
    "recurse on the tuple spine so unfolding shrinks it"
>;

type TDistributiveFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "distributive case split inside a recursive cycle",
    "lift the union analysis out of the cycle"
>;

type TCrossProductFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "unbounded template image inside a recursive cycle",
    "bound the substituted parameter to a finite union"
>;

type TTextsNodeStage = (...args: TTextListArg) => TNativeIsNodeStep;

type THeadTextsStep = <TNode extends INativeNode>(
    ...args: TNativeNodeArg<TNode>
) => THeadTextsBatch<TNode>;

type THeadDrainStep = <TList extends Array<string>>(
    ...args: THeadDrainArg<TList>
) => TList;

type TNativeFileArmStep = <TPath extends string>(
    ...args: TNativeLocatedArgs<TPath>
) => TDedupeBatch<TPath>;

type TNonConsumingStep = <TAlias extends IAliasDecl>(
    ...args: TAliasOf<TAlias>
) => TNonConsumingFinding<TAlias>;

type TDistributiveStep = <TAlias extends IAliasDecl>(
    ...args: TAliasOf<TAlias>
) => TDistributiveFinding<TAlias>;

type TCrossProductStep = <TAlias extends IAliasDecl>(
    ...args: TAliasOf<TAlias>
) => TCrossProductFinding<TAlias>;
export type {
    TCrossProductFinding,
    TCrossProductStep,
    TDistributiveFinding,
    TDistributiveStep,
    THeadDrainArg,
    THeadDrainPair,
    THeadDrainStep,
    THeadTextsBatch,
    THeadTextsStep,
    TNativeFileArmStep,
    TNativeLocatedArgs,
    TNonConsumingFinding,
    TNonConsumingStep,
    TTextsNodeStage,
};
