// The gateway has already authenticated these requests. The email port
// records each command without attempting delivery.
export const authenticatedSubject = () => "worker-1";
export const authenticatedEmail = () => "worker@example.invalid";
export const readGatewayIdentityPolicy = () => ({});
export const gatewayHandler = handler => handler;
export const noStoreJsonResponse = (statusCode, body) => ({statusCode, body});
export const emitCurrentTelemetry = () => {};
export const createServiceTelemetry = () => ({});
export const withLambdaTelemetry = (_, handler) => handler;
export const mail = [];
export class SendRawEmailCommand {
    constructor(input) { this.input = input; }
}
export class SESClient {
    async send(command) { mail.push(command); }
}
