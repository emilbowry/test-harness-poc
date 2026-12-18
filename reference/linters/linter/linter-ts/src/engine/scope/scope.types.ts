import type {
    TIsTextStep,
    TTextArg,
} from "../../lints/rules/provenance-comments/provenance-comments.types.ts";

type TPathScopeArg = [string, string];

type TPathScopeStep = (...args: TPathScopeArg) => boolean;

type TCoversForStep = (...args: TTextArg) => TIsTextStep;

type TScopeListArg = [string, Array<string>];

type TMatchesStep = (...args: TScopeListArg) => boolean;
export type {
    TCoversForStep,
    TIsTextStep,
    TMatchesStep,
    TPathScopeArg,
    TPathScopeStep,
    TScopeListArg,
};
