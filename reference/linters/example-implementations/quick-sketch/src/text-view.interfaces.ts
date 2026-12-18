import type {
    Dispatch,
    SetStateAction,
} from "react";

interface IAsyncError extends Error {}

interface IAsyncArray extends Array<string | IAsyncError | IAsyncResponse> {}

interface IAsyncPromise<
    T extends string | IAsyncArray | IAsyncResponse,
> extends Promise<T> {}

interface IAsyncResponse extends Response {}

interface ISetAsyncState<S extends IAsyncArray> extends
    Dispatch<SetStateAction<S>> {}

export type {
    IAsyncArray,
    IAsyncError,
    IAsyncPromise,
    IAsyncResponse,
    ISetAsyncState,
};
