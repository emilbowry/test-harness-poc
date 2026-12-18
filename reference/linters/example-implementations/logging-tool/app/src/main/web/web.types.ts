import type { TCollector } from "../collector/collector.types.js";
import type { IProgressEventListener } from "../../shared/api/api.interfaces.js";
import type { IRequest, IResponse, IHttpServer } from "./web.interfaces.js";

type TSession = [TCollector, Set<IResponse>, IProgressEventListener, number];
type TSessions = Map<string, TSession>;
type TWebState = [TSessions, string, string];
type TWebServer = [IHttpServer, string, VoidFunction];
type TStartWebServer = (...options: [number]) => Promise<TWebServer>;
type TSendJson = (...input: [IResponse, number, unknown]) => void;
type TProgressFor = (...outputs: [Set<IResponse>]) => IProgressEventListener;
type TReadBody = (...input: [IRequest]) => Promise<unknown>;
type TSessionOf = (...input: [TWebState, IRequest, IResponse, boolean]) => TSession | undefined;
type TDispatch = (...input: [string, unknown, TSession]) => Promise<unknown>;
type TRequestHandler = (...input: [IRequest, IResponse]) => void;
type TRequestHandlerFor = (...state: [TWebState]) => TRequestHandler;
type TServe = (...input: [TWebState, IRequest, IResponse]) => Promise<void>;
type TCloseSession = (...input: [TSession]) => void;
export type { TSession, TSessions, TWebState, TWebServer, TStartWebServer, TSendJson, TProgressFor, TReadBody, TSessionOf, TDispatch, TRequestHandlerFor, TServe, TCloseSession };
