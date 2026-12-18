import type { IAsyncPromise, TCell } from "../../shared/contracts/contracts.js";
import type { IHttpResponse } from "./transport.interfaces.js";
type TRequest = <R>(...input: [string, unknown]) => IAsyncPromise<R>;
type TReadResponse = <R>(...input: TCell<IHttpResponse>) => IAsyncPromise<R>;
export type { TRequest, TReadResponse };
