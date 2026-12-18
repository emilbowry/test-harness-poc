import type { IncomingMessage, Server, ServerResponse } from "node:http";
interface IRequest extends IncomingMessage {}
interface IResponse extends ServerResponse {}
interface IHttpServer extends Server {}
export type { IRequest, IResponse, IHttpServer };
