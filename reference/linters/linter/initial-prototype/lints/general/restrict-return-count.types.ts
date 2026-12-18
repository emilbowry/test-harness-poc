import type { ESLintUtils, TSESTree } from "@typescript-eslint/utils";

import type { TContext } from "../type-based/type-based.types";

type TRule = ESLintUtils.RuleModule<"earlyReturn" | "tooManyReturns", [number]>;

type TStack = Array<number>;

type TStackOpArgs = [TStack];

type TStackOp = (...args: TStackOpArgs) => void;

type TMaybeCount = number | undefined;

type TReportTuple = readonly [string, string];

type TNumberPairArgs = [number, number];

type TMakeData = (...args: TNumberPairArgs) => TReportTuple;

type TReportIfExceededArgs = [TContext<TRule>, TSESTree.Node, number, number,
];

type TReportIfExceeded = (...args: TReportIfExceededArgs) => void;

type TPopArgs = [TStack, TContext<TRule>, TSESTree.Node, number,
];

type TPop = (...args: TPopArgs) => void;

type TFunctionNodeTypes = Set<string>;

type TIsFinalReturnArgs = [TSESTree.ReturnStatement];

type TIsFinalReturn = (...args: TIsFinalReturnArgs) => boolean;

type TReportEarlyArgs = [TContext<TRule>, TSESTree.ReturnStatement,
];

type TReportEarly = (...args: TReportEarlyArgs) => void;

type TReturnHandlerArgs = [TSESTree.ReturnStatement];

type TReturnHandler = (...args: TReturnHandlerArgs) => void;

type THandleReturnArgs = [TStack, TContext<TRule>, TSESTree.ReturnStatement,
];

type THandleReturn = (...args: THandleReturnArgs) => void;

type TNodeHandlerArgs = [TSESTree.Node];

type TNodeHandler = (...args: TNodeHandlerArgs) => void;

type TMakeOnEnterArgs = [TStack];

type TMakeOnEnter = (...args: TMakeOnEnterArgs) => TNodeHandler;

type TMakeNodeHandlerArgs = [TPop, TStack, TContext<TRule>, number,
];

type TMakeNodeHandler = (...args: TMakeNodeHandlerArgs) => TNodeHandler;

type TMakeReturnHandlerArgs = [THandleReturn, TStack, TContext<TRule>,
];

type TMakeReturnHandler = (...args: TMakeReturnHandlerArgs) => TReturnHandler;

export type {
    TFunctionNodeTypes,
    THandleReturn,
    THandleReturnArgs,
    TIsFinalReturn,
    TIsFinalReturnArgs,
    TMakeData,
    TMakeNodeHandler,
    TMakeNodeHandlerArgs,
    TMakeOnEnter,
    TMakeOnEnterArgs,
    TMakeReturnHandler,
    TMakeReturnHandlerArgs,
    TMaybeCount,
    TNodeHandler,
    TNodeHandlerArgs,
    TNumberPairArgs,
    TPop,
    TPopArgs,
    TReportEarly,
    TReportEarlyArgs,
    TReportIfExceeded,
    TReportIfExceededArgs,
    TReportTuple,
    TReturnHandler,
    TReturnHandlerArgs,
    TRule,
    TStack,
    TStackOp,
    TStackOpArgs,
};
