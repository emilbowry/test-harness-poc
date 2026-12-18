import type { ESLintUtils, TSESTree } from "@typescript-eslint/utils";

import type { TContext } from "../lints.types";

type TRule = ESLintUtils.RuleModule<"tooDeep", [number]>;

type TMatch = null | RegExpMatchArray;

type TSourceCode = TContext<TRule>["sourceCode"];

type TTextInputArgs = [string];

type TStringToNumber = (...args: TTextInputArgs) => number;

type TReportData = [string, string];

type TNumberPairArgs = [number, number];

type TMakeData = (...args: TNumberPairArgs) => TReportData;

const makeData: TMakeData = (depth, max) => [String(depth), String(max)];

type TLoc = TSESTree.SourceLocation;

type TMakeLoc = (...args: TNumberPairArgs) => TLoc;

const makeLoc: TMakeLoc = (lineNum, len) => ({
    end: { column: len, line: lineNum },
    start: { column: 0, line: lineNum },
});

type TGetLeading = (...args: TTextInputArgs) => string;

type TCheckLineArgs = [
    TContext<TRule>,
    TSESTree.Program,
    number,
    string,
    number,
];

type TCheckLine = (...args: TCheckLineArgs) => void;

type TLineHandlerArgs = [string, number];

type TLineHandler = (...args: TLineHandlerArgs) => void;

type TMakeLineHandlerArgs = [
    TCheckLine,
    TContext<TRule>,
    TSESTree.Program,
    number,
];

type TMakeLineHandler = (...args: TMakeLineHandlerArgs) => TLineHandler;

type TCheckLinesArgs = [
    TContext<TRule>,
    TSESTree.Program,
    number,
];

type TCheckLines = (...args: TCheckLinesArgs) => void;

type TProgramHandlerArgs = [TSESTree.Program];

type TProgramHandler = (...args: TProgramHandlerArgs) => void;

type TMakeProgramHandlerArgs = [
    TCheckLines,
    TContext<TRule>,
    number,
];

type TMakeProgramHandler = (
    ...args: TMakeProgramHandlerArgs
) => TProgramHandler;
export { makeData, makeLoc };
export type {
    TCheckLine,
    TCheckLineArgs,
    TCheckLines,
    TCheckLinesArgs,
    TGetLeading,
    TLineHandler,
    TLineHandlerArgs,
    TLoc,
    TMakeData,
    TMakeLineHandler,
    TMakeLineHandlerArgs,
    TMakeLoc,
    TMakeProgramHandler,
    TMakeProgramHandlerArgs,
    TMatch,
    TNumberPairArgs,
    TProgramHandler,
    TProgramHandlerArgs,
    TReportData,
    TRule,
    TSourceCode,
    TStringToNumber,
    TTextInputArgs,
};
