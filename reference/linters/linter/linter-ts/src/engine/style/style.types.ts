import type { ILintMessage, ILintResult } from "./style.interfaces.ts";

type TStyleFinding = [string, number, string, string];

type TLintResultArg = [ILintResult];

type TLintMessageArg = [ILintMessage];

type TStyleArg = [TStyleFinding];

type TMsgPair<TPath extends string> = [ILintMessage, TPath];

type TMsgFoldArg<TPath extends string> = [Array<ILintMessage>, TPath];

type TMsgFoldBatch<TPath extends string> = [Array<TMsgPair<TPath>>, TPath];

type TMsgFoldStep = <TPath extends string>(
    ...args: TMsgFoldArg<TPath>
) => TMsgFoldBatch<TPath>;

type TPairArg = [TMsgPair<string>];
export type {
    TLintMessageArg,
    TLintResultArg,
    TMsgFoldArg,
    TMsgFoldBatch,
    TMsgFoldStep,
    TMsgPair,
    TPairArg,
    TStyleArg,
    TStyleFinding,
};
