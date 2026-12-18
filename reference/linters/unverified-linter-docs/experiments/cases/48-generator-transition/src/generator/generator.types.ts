type TList<T> = readonly ["nil"] | readonly ["cons", T, TList<T>];
type TValue = "undefined" | "next-a" | "next-b" | "stop-a" | "stop-b" |
    "first" | "second" | "cleanup" | "body-return";
type TError = "boom-a" | "boom-b";
type TRequestId = "q0" | "q1" | "q2" | "q3" | "q4" | "q5" | "q6";
type TRequest =
    | readonly [TRequestId, "next", TValue]
    | readonly [TRequestId, "return", TValue]
    | readonly [TRequestId, "throw", TError];
type TCompletion = readonly ["return", TValue] | readonly ["throw", TError];
type TFrame = readonly ["start"] | readonly ["first"] |
    readonly ["second"] | readonly ["finally", TCompletion] | readonly ["done"];
type TTrace = readonly ["start"] | readonly ["yield", "first" | "second" | "cleanup"] |
    readonly ["resume", TValue] | readonly ["body-end"] |
    readonly ["finally-enter"] | readonly ["finally-exit"];
type TOutcome = readonly [TRequestId, "fulfilled", TValue, boolean] |
    readonly [TRequestId, "rejected", TError];
type TPending = readonly ["idle"] | readonly ["pending", TOutcome] |
    readonly ["await-finally", TRequest, TCompletion];
type TState = readonly [TFrame, TPending, TList<TRequest>, TList<TTrace>];
type TResumed = readonly [TFrame, TPending, TList<TTrace>];
type TDrain = readonly [TState, TList<TOutcome>];

export type {
    TList, TValue, TError, TRequestId, TRequest, TCompletion, TFrame,
    TTrace, TOutcome, TPending, TState, TResumed, TDrain,
};
