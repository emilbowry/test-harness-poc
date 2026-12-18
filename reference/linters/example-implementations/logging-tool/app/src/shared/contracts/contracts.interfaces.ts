import type path from "node:path";

interface IDependencies extends Array<unknown> {}

interface IAsyncPromise<T extends unknown> extends Promise<T> {}

interface IPathBoundary extends path.PlatformPath {}

interface IProcessBoundary extends NodeJS.Process {}

export type {
    IAsyncPromise,
    IDependencies,
    IPathBoundary,
    IProcessBoundary,
};
