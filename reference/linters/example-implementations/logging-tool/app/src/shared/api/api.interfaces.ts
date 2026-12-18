interface IProgressEventListener extends Function {
    (progress: unknown): unknown;
}

interface IProgressSubscription extends Function {
    (listener: IProgressEventListener): VoidFunction;
}

export type { IProgressEventListener, IProgressSubscription };
