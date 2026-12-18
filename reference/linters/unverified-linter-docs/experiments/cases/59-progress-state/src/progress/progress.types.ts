type TNumber = number;
type TBoolean = boolean;
type TProgressLocation = "progress-a" | "progress-b";
type TFileLocation = "file-a" | "file-b";
type TListener = "listener-a" | "listener-b";
type TClock = "clock-a" | "clock-b";
type TPhase = "scanning" | "transferring" | "complete";
type TMaybeText = string | null;
type TMaybeNumber = number | null;
type TState = [number, number, number, number, number, number, number, number];
type TFile = [string, string, number];
type TWorld = [TState, TState, TFile, TFile];
type TInput = [TPhase, TMaybeText, number, boolean];
type TProgress = [
    number, TPhase, number, number, number, number,
    TMaybeText, number, TMaybeNumber, number,
];
type TReporter = [TProgressLocation, TListener, TClock];
type TCompletion = [TProgressLocation, TFileLocation, TReporter];
type TCountResult = ["count", number];
type TReportResult = ["report"];
type TResult = TCountResult | TReportResult;
type TError = "clock-error" | "listener-error";
type TClockReceiver = ["reporter-deps", TReporter];
type TListenerReceiver = ["listener-deps", TListener];
type TClockOperation = ["clock", TClock, TClockReceiver];
type TListenerOperation = [
    "listener", TListener, TListenerReceiver, TProgress,
];
type TAfterClock = ["after-clock", TReporter, TInput, number, TResult];
type TAfterListener = ["after-listener", TResult];
type TDone = ["done", TWorld, TResult];
type TRaised = ["raised", TWorld, TError];
type TClockRequest = ["request-clock", TWorld, TClockOperation, TAfterClock];
type TListenerRequest = [
    "request-listener", TWorld, TListenerOperation, TAfterListener,
];
type TTransition = TDone | TRaised | TClockRequest | TListenerRequest;
type TClockOk = ["ok", number];
type TListenerOk = ["ok"];
type TThrown = ["throw", TError];
type TClockReply = TClockOk | TThrown;
type TListenerReply = TListenerOk | TThrown;
type TGetStateArgs = [TWorld, TProgressLocation];
type TGetState = (...args: TGetStateArgs) => TState;
type TPutStateArgs = [TWorld, TProgressLocation, TState];
type TPutState = (...args: TPutStateArgs) => TWorld;
type TGetFileArgs = [TWorld, TFileLocation];
type TGetFile = (...args: TGetFileArgs) => TFile;
type TCounterArgs = [TState, number, number];
type TWithCounters = (...args: TCounterArgs) => TState;
type TTimeArgs = [TState, number];
type TWithTime = (...args: TTimeArgs) => TState;
type TScalarArgs = [number];
type TScalar = (...args: TScalarArgs) => number;
type TMeasureArgs = [TState, TInput, number];
type TSpeed = (...args: TMeasureArgs) => number;
type TMeasure = (...args: TMeasureArgs) => TProgress;
type TDueArgs = [TInput, number, number];
type TDue = (...args: TDueArgs) => boolean;
type TEnterArgs = [TWorld, TReporter, TInput, TResult];
type TEnter = (...args: TEnterArgs) => TClockRequest;
type TBeginCompleteArgs = [TWorld, TCompletion, number];
type TBeginComplete = (...args: TBeginCompleteArgs) => TClockRequest;
type TBeginReportArgs = [TWorld, TReporter, TInput];
type TBeginReport = (...args: TBeginReportArgs) => TClockRequest;
type TResumeClockArgs = [TWorld, TAfterClock, TClockReply];
type TResumeClock = (...args: TResumeClockArgs) => TTransition;
type TResumeListenerArgs = [TWorld, TAfterListener, TListenerReply];
type TResumeListener = (...args: TResumeListenerArgs) => TTransition;
type TAtTimeArgs = [TWorld, TAfterClock, number];
type TAtTime = (...args: TAtTimeArgs) => TTransition;
export type {
    TNumber, TBoolean, TAtTimeArgs, TAtTime,
    TProgressLocation, TFileLocation, TListener, TClock, TPhase,
    TMaybeText, TMaybeNumber, TState, TFile, TWorld, TInput, TProgress,
    TReporter, TCompletion, TCountResult, TReportResult, TResult, TError,
    TClockReceiver, TListenerReceiver, TClockOperation, TListenerOperation,
    TAfterClock, TAfterListener, TDone, TRaised, TClockRequest,
    TListenerRequest, TTransition, TClockOk, TListenerOk, TThrown,
    TClockReply, TListenerReply, TGetStateArgs, TGetState, TPutStateArgs,
    TPutState, TGetFileArgs, TGetFile, TCounterArgs, TWithCounters,
    TTimeArgs, TWithTime, TScalarArgs, TScalar, TMeasureArgs, TSpeed,
    TMeasure, TDueArgs, TDue, TEnterArgs, TEnter, TBeginCompleteArgs,
    TBeginComplete, TBeginReportArgs, TBeginReport, TResumeClockArgs,
    TResumeClock, TResumeListenerArgs, TResumeListener,
};
