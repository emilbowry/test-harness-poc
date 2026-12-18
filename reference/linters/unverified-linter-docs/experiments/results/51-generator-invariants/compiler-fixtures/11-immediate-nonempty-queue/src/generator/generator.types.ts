type TValue = "undefined" | "next-a" | "next-b" | "stop-a" | "stop-b" |
    "first" | "second" | "cleanup" | "body-return";
type TError = "boom-a" | "boom-b";
type TRequestId = "q0" | "q1" | "q2" | "q3" | "q4" | "q5" | "q6";
type TNext = [TRequestId, "next", TValue];
type TReturn = [TRequestId, "return", TValue];
type TThrow = [TRequestId, "throw", TError];
type TSuccessRequest = TNext | TReturn;
type TAbruptRequest = TReturn | TThrow;
type TRequest = TNext | TAbruptRequest;
type TReturned = ["return", TValue];
type TThrown = ["throw", TError];
type TCompletion = TReturned | TThrown;
type TYieldValue = "first" | "second" | "cleanup";
type TFirstOutcome = [TRequestId, "fulfilled", "first", false];
type TSecondOutcome = [TRequestId, "fulfilled", "second", false];
type TCleanupOutcome = [TRequestId, "fulfilled", "cleanup", false];
type TYieldOutcome = TFirstOutcome | TSecondOutcome | TCleanupOutcome;
type TReturnOutcome = [TRequestId, "fulfilled", TValue, true];
type TThrowOutcome = [TRequestId, "rejected", TError];
type TTerminalOutcome = TReturnOutcome | TThrowOutcome;
type TOutcome = TYieldOutcome | TTerminalOutcome;
type TStart = ["start"];
type TFirst = ["first"];
type TSecond = ["second"];
type TFinally = ["finally", TCompletion];
type TDone = ["done"];
type TBodyPhase = TFirst | TSecond;
type TResumablePhase = TBodyPhase | TFinally;
type TAfterStartPhase = TResumablePhase | TDone;
type TIdlePhase = TStart | TAfterStartPhase;
type TYieldFirst = ["yield-first", TRequestId];
type TYieldSecond = ["yield-second", TRequestId];
type TYieldFinally = ["yield-finally", TRequestId, TCompletion];
type TTerminal = ["terminal", TTerminalOutcome];
type TAwaitFinally = ["await-finally", TRequestId, TValue];
type TEndPhase = TTerminal | TAwaitFinally;
type TAfterSecondPhase = TYieldFinally | TEndPhase;
type TAfterFirstPhase = TYieldSecond | TAfterSecondPhase;
type TActivePhase = TYieldFirst | TAfterFirstPhase;
type TYieldTrace = ["yield", TYieldValue];
type TResumeTrace = ["resume", TValue];
type TBodyEndTrace = ["body-end"];
type TFinallyEnterTrace = ["finally-enter"];
type TFinallyExitTrace = ["finally-exit"];
type TTrace = TStart | TYieldTrace | TResumeTrace | TBodyEndTrace |
    TFinallyEnterTrace | TFinallyExitTrace;
type TListItem = TRequest | TTrace | TOutcome;
type TNil = ["nil"];
type TCons<V extends TListItem> = ["cons", V, TList<V>];
type TList<V extends TListItem> = TNil | TCons<V>;
type TRequestList = TList<TRequest>;
type TRequestCons = TCons<TRequest>;
type TTraceList = TList<TTrace>;
type TOutcomeList = TList<TOutcome>;
type TIdleStartState = ["idle", TStart, TTraceList];
type TIdleFirstState = ["idle", TFirst, TTraceList];
type TIdleSecondState = ["idle", TSecond, TTraceList];
type TIdleFinallyState = ["idle", TFinally, TTraceList];
type TIdleDoneState = ["idle", TDone, TTraceList];
type TIdleState = TIdleStartState | TIdleFirstState | TIdleSecondState |
    TIdleFinallyState | TIdleDoneState;
type TActiveState = ["active", TActivePhase, TRequestList, TTraceList];
type TImmediateState = ["active", TActivePhase, TNil, TTraceList];
type TState = TIdleState | TActiveState;
type TInitial = ["idle", TStart, TNil];
type TSettledFirst = [TIdleFirstState, TFirstOutcome];
type TSettledSecond = [TIdleSecondState, TSecondOutcome];
type TSettledFinally = [TIdleFinallyState, TCleanupOutcome];
type TSettledDone = [TIdleDoneState, TTerminalOutcome];
type TSettled = TSettledFirst | TSettledSecond | TSettledFinally |
    TSettledDone;
type TDrained = [TIdleState, TOutcomeList];

type TAppendArgs<V extends TListItem> = [TList<V>, V];
type TAppend = <V extends TListItem>(...args: TAppendArgs<V>) => TList<V>;
type TRequestTrace = [TRequest, TTraceList];
type TRequestStage = (...args: TRequestTrace) => TImmediateState;
type TSuccessTrace = [TSuccessRequest, TTraceList];
type TCompletedSuccess = (...args: TSuccessTrace) => TImmediateState;
type TNextTrace = [TNext, TTraceList];
type TBeginNext = (...args: TNextTrace) => TImmediateState;
type TFinallyYieldArgs = [TRequestId, TCompletion, TTraceList];
type TFinallyYield = (...args: TFinallyYieldArgs) => TImmediateState;
type TBodyNextArgs = [TBodyPhase, TNext, TTraceList];
type TBodyNext = (...args: TBodyNextArgs) => TImmediateState;
type TBodyAbruptArgs = [TAbruptRequest, TTraceList];
type TBodyAbrupt = (...args: TBodyAbruptArgs) => TImmediateState;
type TBodyRequestArgs = [TBodyPhase, TRequest, TTraceList];
type TBodyRequest = (...args: TBodyRequestArgs) => TImmediateState;
type TFinallyNextArgs = [TCompletion, TNext, TTraceList];
type TFinallyNext = (...args: TFinallyNextArgs) => TImmediateState;
type TFinallyRequestArgs = [TCompletion, TRequest, TTraceList];
type TFinallyRequest = (...args: TFinallyRequestArgs) => TImmediateState;
type TResumableArgs = [TResumablePhase, TRequest, TTraceList];
type TResumable = (...args: TResumableArgs) => TImmediateState;
type TAfterStartArgs = [TAfterStartPhase, TRequest, TTraceList];
type TAfterStart = (...args: TAfterStartArgs) => TImmediateState;
type TEnqueueIdleArgs = [TIdleState, TRequest];
type TEnqueueIdle = (...args: TEnqueueIdleArgs) => TImmediateState;
type TEnqueueActiveArgs = [TActiveState, TRequest];
type TEnqueueActive = (...args: TEnqueueActiveArgs) => TActiveState;
type TEnqueueArgs = [TState, TRequest];
type TEnqueue = (...args: TEnqueueArgs) => TActiveState;
type TSettleEndArgs = [TEndPhase, TTraceList];
type TSettleEnd = (...args: TSettleEndArgs) => TSettled;
type TSettleAwaitArgs = [TAwaitFinally, TTraceList];
type TSettleAwait = (...args: TSettleAwaitArgs) => TSettled;
type TSettleAfterSecondArgs = [TAfterSecondPhase, TTraceList];
type TSettleAfterSecond = (...args: TSettleAfterSecondArgs) => TSettled;
type TSettleAfterFirstArgs = [TAfterFirstPhase, TTraceList];
type TSettleAfterFirst = (...args: TSettleAfterFirstArgs) => TSettled;
type TSettleArgs = [TActivePhase, TTraceList];
type TSettle = (...args: TSettleArgs) => TSettled;
type TDrainConsArgs = [TRequestCons, TIdleState, TOutcomeList];
type TDrainCons = (...args: TDrainConsArgs) => TDrained;
type TDrainActiveArgs = [TActiveState, TOutcomeList];
type TDrainActive = (...args: TDrainActiveArgs) => TDrained;
type TDrainArgs = [TState, TOutcomeList];
type TDrain = (...args: TDrainArgs) => TDrained;
type TTraceOfArgs = [TState];
type TTraceOf = (...args: TTraceOfArgs) => TTraceList;

export type {
    TValue, TError, TRequestId, TNext, TReturn, TThrow, TRequest,
    TCompletion, TYieldOutcome, TTerminalOutcome, TOutcome, TTrace,
    TListItem, TNil, TList, TRequestList, TTraceList, TOutcomeList,
    TIdlePhase, TActivePhase, TIdleState, TActiveState, TImmediateState,
    TState, TInitial,
    TSettled, TDrained, TAppend, TRequestStage, TCompletedSuccess,
    TBeginNext, TFinallyYield, TBodyNext, TBodyAbrupt, TBodyRequest,
    TFinallyNext, TFinallyRequest, TResumable, TAfterStart, TEnqueueIdle,
    TEnqueueActive, TEnqueue, TSettleAwait, TSettleEnd,
    TSettleAfterSecond, TSettleAfterFirst, TSettle, TDrainCons,
    TDrainActive, TDrain, TTraceOf,
};
