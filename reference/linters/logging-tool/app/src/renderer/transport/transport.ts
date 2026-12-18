import type {
    TConfiguredRequest, TAvailabilityRequest, TTransferRequest,
    TLoginRequest, TTransferApi,
} from "../../shared/api/api.types.js";
import type { IProgressSubscription } from "../../shared/api/api.interfaces.js";
import type { TRequest, TReadResponse } from "./transport.types.js";

const readResponse: TReadResponse = async (...input) => {
    const value = await input[0].json();
    if (!input[0].ok) throw new Error(typeof value === "string" ? value : "Request failed");
    return value;
};

const request: TRequest = async (...input) => {
    const response = await fetch(input[0], {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify(input[1]),
    });
    return readResponse(response);
};

const configured: TConfiguredRequest = (...query) => request("/api/configured", query);
const availability: TAvailabilityRequest = (...query) => request("/api/availability", query);
const start: TTransferRequest = async (...query) => {
    try {
        return await request("/api/start", query);
    } catch (error) {
        return [[false, null, 0, error instanceof Error ? error.message : "Connection lost"], query];
    }
};
const login: TLoginRequest = async (...query) => {
    try {
        return await request("/api/login", query);
    } catch (error) {
        return [[false, null, error instanceof Error ? error.message : "Connection lost"], query[0]];
    }
};
const progress: IProgressSubscription = (listener) => {
    const source = new EventSource("/api/progress");
    source.onmessage = (message) => listener(JSON.parse(message.data));
    return () => source.close();
};

const transferApi: TTransferApi = { configured, availability, start, login, progress };
export { transferApi };
