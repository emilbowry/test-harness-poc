type IAsyncPromise<T> = Promise<T>;
type IDependencies = unknown[];
type IFtpResponse = { code: number; message: string };
type TManifestFile = [string, string, number];
type TProgressState = [number, number, number, number, number, number, number, number];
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
let countObserve: (stage: string, value: number) => void = () => {};
const configure = (observer: typeof observe, counter: typeof countObserve = () => {}) => { observe = observer; countObserve = counter; };
type TTruth = boolean;
type TCell<T> = [T];
type TProgressInput = [string, string | null, number, boolean];
type TProgressOfDeps = [TProgressState, TProgressInput, number];
type TTransferProgress = [number, string, number, number, number, number, string | null, number, number | null, number];
type TProgressOfResult<D extends TProgressOfDeps> = TTransferProgress;
type TProgressOf = (...deps: TProgressOfDeps) => TTransferProgress;
type TSpeedOf = (...deps: TProgressOfDeps) => number;
type TProgressMeasures = ["speed", number, number, number];
type TProgressDueDeps = [TProgressInput, number, number];
type TProgressTiming = ["timing", number, number];
type TProgressDue = (...deps: TProgressDueDeps) => boolean;
type TEffectSink<D extends unknown[], I extends unknown[]> = (...state: [D, I]) => [D, I];
type IProgressEventListener = (progress: TTransferProgress) => unknown;
type TProgressReporterDeps<D extends unknown[]> = [TProgressState, [TEffectSink<D, [TTransferProgress]>, D], () => number];
type TProgressReporterFor = <D extends unknown[]>(...deps: TProgressReporterDeps<D>) => (...input: TProgressInput) => [TProgressReporterDeps<D>, TProgressInput];
const MILLISECONDS_PER_SECOND = 1000;
const PROGRESS_INTERVAL = 250;

const speedOf: TSpeedOf = (...deps) => {
    const measures: TProgressMeasures = [
        "speed",
        deps[0][3] + deps[1][2],
        deps[2] - deps[0][5],
        ZERO,
    ];
    if (measures[2] > ZERO) {
        measures[3] = measures[1];
        measures[3] *= MILLISECONDS_PER_SECOND;
        measures[3] /= measures[2];
    }
    return measures[3];
};

const progressOf: TProgressOf = (...deps) => {
    const progress: TProgressOfResult<typeof deps> = [
        deps[0][0],
        deps[1][0],
        deps[0][1],
        deps[0][2],
        deps[0][3] + deps[1][2],
        deps[0][4],
        deps[1][1],
        ZERO,
        null,
        Math.max(0, (deps[2] - deps[0][7]) / MILLISECONDS_PER_SECOND),
    ];
    progress[7] = speedOf(deps[0], deps[1], deps[2]);
    const eta: TProgressMeasures = [
        "speed",
        progress[5],
        progress[7],
        ZERO,
    ];
    eta[1] -= progress[4];
    eta[1] /= eta[2];
    if (progress[7] > ZERO) {
        progress[8] = eta[1];
    }
    return progress;
};

const progressDue: TProgressDue = (...deps) => {
    const timing: TProgressTiming = ["timing", deps[2], deps[1]];
    timing[1] -= timing[2];
    const due: TTruth = timing[1] >= PROGRESS_INTERVAL;
    return deps[0][3] ? TRUE : due;
};

const progressReporterFor: TProgressReporterFor = (...deps) =>
    (...input) => {
        const dueDeps: TProgressDueDeps = [
            input,
            deps[0][6],
            deps[2](),
        ];
        const due: TTruth = progressDue(...dueDeps);
        const progressDeps: TProgressOfDeps = [
            deps[0],
            input,
            dueDeps[2],
        ];
        const progress: TTransferProgress = progressOf(...progressDeps);
        if (due) {
            deps[0][6] = dueDeps[2];
            deps[1][0](deps[1][1], [progress]);
        }
        return [deps, input];
    };

const progressSend: TEffectSink<
    TCell<IProgressEventListener>,
    TCell<TTransferProgress>
> = (...state) => {
    state[0][0](state[1][0]);
    return state;
};

const ftpProgressFor: TFtpProgressFor = (...deps) => (...input) => {
    deps[0]("transferring", deps[1][0], input[0].bytes, FALSE);
    return [deps, input];
};

const transferGateSelect: TTransferGateSelect = (...gate) => { observe(["event", "gate:select"]); countObserve("gate", gate[0][1]); return gate[0][1]; };

const gateTransfer: TGateTransfer = (...deps) => {
    observe(["event", "gate:create"]); countObserve("retain", deps[1]);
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
        observe(["event", "complete"]); countObserve("complete", count[0]);
        deps[3][1] += 1;
        deps[3][3] += deps[1][2];
        deps[2]("transferring", null, ZERO, TRUE);
        return [deps, count];
    };

const ftpTransferFor: TFtpTransferFor = (...deps) => (...completed) => {
    observe(["event", "transfer"]); countObserve("prior", completed[0]);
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

const transferCountSelect: TTransferCountSelect = (...result) => { observe(["event", "count:select"]); countObserve("select", result[0][1][0]); return result[0][1][0]; };

const increment: TIncrement = (...count) => { observe(["event", "count:increment"]); countObserve("increment-input", count[0]); const incremented = count[0] + COUNT_INCREMENT; countObserve("increment-output", incremented); return incremented; };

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

export { configure, progressReporterFor, progressSend, transferCompleteFor, transferFoldFor, gateTransfer };
