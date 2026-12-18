import type {
    TCoversForStep,
    TIsTextStep,
    TMatchesStep,
    TPathScopeStep,
} from "./scope.types.ts";

const isRootScope: TIsTextStep = (...args) => args[0] === ".";

const isExactScope: TPathScopeStep = (...args) => args[0] === args[1];

const isUnderScope: TPathScopeStep = (...args) =>
    args[0].startsWith(`${args[1]}/`);

const isRootOrExact: TPathScopeStep = (...args) =>
    isRootScope(args[1]) || isExactScope(args[0], args[1]);

const scopeCovers: TPathScopeStep = (...args) =>
    isRootOrExact(args[0], args[1]) || isUnderScope(args[0], args[1]);

const coversFor: TCoversForStep = (...args) =>
    (...inner) => scopeCovers(args[0], inner[0]);

const matches: TMatchesStep = (...args) => {
    const covers: TIsTextStep = coversFor(args[0]);
    return args[1].some(covers);
};
export { matches };
