type IAsyncPromise<T> = Promise<T>;
type IDependencies = unknown[];
type IFtpResponse = { code: number; message: string };
type TManifestFile = [string, string, number];
type TProgressState = [number, number, number, number];
type TReporter = (...args: [string, string | null, number, boolean]) => void;
type TFtpProgress<D> = (...input: [{ bytes: number }]) => unknown;
type IFtpClient = { trackProgress: (callback?: TFtpProgress<IDependencies>) => unknown; downloadTo: (destination: string, remote: string) => Promise<IFtpResponse> };
type TFtpProgressFor = (...deps: [TReporter, TManifestFile]) => TFtpProgress<IDependencies>;
type TProtocolTransferResult = string | IFtpResponse;
type TTransferGate<V extends number> = [TProtocolTransferResult, V];
type TTransferGatePromises<V extends number> = [Promise<TProtocolTransferResult>, Promise<V>];
type TTransferGateSelect = <G extends TTransferGate<number>>(...gate: [G]) => G[1];
type TGateTransfer = <V extends number>(...deps: [Promise<TProtocolTransferResult>, V]) => Promise<V>;
type TFtpProgressStopDeps = [IFtpClient];
type TEffectWire<D extends unknown[]> = [() => void, D];
type TEffectWireOf<D extends unknown[]> = (...deps: D) => TEffectWire<D>;
type TFtpDeps = [IFtpClient, TManifestFile, TReporter, TProgressState];
type TTransferComplete<D extends TFtpDeps> = <N extends number>(...count: [N]) => [D, [N]];
type TTransferCompleteFor = <D extends TFtpDeps>(...deps: D) => TTransferComplete<D>;
type TFtpTransferFor = (...deps: TFtpDeps) => (...completed: [number]) => Promise<[TFtpDeps, [number]]>;
type TTransferCountSelect = (...result: [[TFtpDeps, [number]]]) => number;
type TIncrement = (...count: [number]) => number;
type TFoldDeps = [IFtpClient, TReporter, TProgressState];
type TTransferFoldFor = (...deps: TFoldDeps) => (...step: [[Promise<number>, TFoldDeps], TManifestFile]) => [Promise<number>, TFoldDeps];
type TAnyTransfer = (...completed: [number]) => Promise<[TFtpDeps, [number]]>;
type TTransferEffectPromise<D> = Promise<[TFtpDeps, [number]]>;
type TAsyncCount = Promise<number>;
const ZERO = 0;
const TRUE = true;
const FALSE = false;
const COUNT_INCREMENT = 1;
class SftpClient {}
const sftpTransferFor: TFtpTransferFor = () => { throw new Error("Excluded SFTP branch"); };
let observe: (event: [string, string]) => void = () => {};
const configure = (observer: typeof observe) => { observe = observer; };

const ftpProgressFor: TFtpProgressFor = (...deps) => (...input) => {
    deps[0]("transferring", deps[1][0], input[0].bytes, FALSE);
    return [deps, input];
};

const transferGateSelect: TTransferGateSelect = (...gate) => { observe(["event", "gate:select"]); return gate[0][1]; };

const gateTransfer: TGateTransfer = (...deps) => {
    observe(["event", "gate:create"]);
    const retained: IAsyncPromise<typeof deps[1]> = Promise.resolve(
        deps[1],
    );
    const promises: TTransferGatePromises<typeof deps[1]> = [
        deps[0],
        retained,
    ];
    const gated: IAsyncPromise<TTransferGate<typeof deps[1]>> =
        Promise.all(promises);
    return gated.then(transferGateSelect);
};

const ftpProgressStopWireOf: TEffectWireOf<TFtpProgressStopDeps> = (
    ...client
) => [
    function () {
        client[0].trackProgress();
    },
    client,
];

const transferCompleteFor: TTransferCompleteFor = (...deps) =>
    (...count) => {
        observe(["event", "complete"]);
        deps[3][1] += 1;
        deps[3][3] += deps[1][2];
        deps[2]("transferring", null, ZERO, TRUE);
        return [deps, count];
    };

const ftpTransferFor: TFtpTransferFor = (...deps) => (...completed) => {
    observe(["event", "transfer"]);
    deps[2]("transferring", deps[1][0], ZERO, TRUE);
    const progress: TFtpProgress<IDependencies> = ftpProgressFor(
        deps[2],
        deps[1],
    );
    deps[0].trackProgress(progress);
    const stopped: TEffectWire<TFtpProgressStopDeps> =
        ftpProgressStopWireOf(deps[0]);
    const response: IAsyncPromise<IFtpResponse> = deps[0].downloadTo(
        deps[1][1],
        deps[1][0],
    );
    const transferred: IAsyncPromise<TProtocolTransferResult> =
        response.finally(stopped[0]);
    const gated: IAsyncPromise<typeof completed[0]> = gateTransfer(
        transferred,
        completed[0],
    );
    const complete: TTransferComplete<typeof deps> =
        transferCompleteFor(...deps);
    return gated.then(complete);
};

const transferCountSelect: TTransferCountSelect = (...result) => { observe(["event", "count:select"]); return result[0][1][0]; };

const increment: TIncrement = (...count) => { observe(["event", "count:increment"]); return count[0] + COUNT_INCREMENT; };

const transferFoldFor: TTransferFoldFor = (...deps) => (...step) => {
    const transfer: TAnyTransfer = deps[0] instanceof SftpClient
        ? sftpTransferFor(deps[0], step[1], deps[1], deps[2])
        : ftpTransferFor(deps[0], step[1], deps[1], deps[2]);
    const transferred: TTransferEffectPromise<IDependencies> =
        step[0][0].then(transfer);
    const selected: TAsyncCount = transferred.then(transferCountSelect);
    const incremented: TAsyncCount = selected.then(increment);
    return [incremented, deps];
};

const directGate: TGateTransfer = (...deps) => {
    observe(["event", "gate:create"]);
    return deps[0].then(() => { observe(["event", "gate:select"]); return deps[1]; });
};

export { configure, transferFoldFor, gateTransfer, directGate };
