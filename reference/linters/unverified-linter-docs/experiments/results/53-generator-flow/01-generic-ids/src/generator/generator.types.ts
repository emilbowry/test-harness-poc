type TValue = "undefined" | "next-a" | "next-b" | "stop-a" | "stop-b" |
    "first" | "second" | "cleanup" | "body-return";
type TError = "boom-a" | "boom-b";
type TRequestId = "q0" | "q1" | "q2" | "q3" | "q4" | "q5" | "q6";
type TNext<I extends TRequestId = TRequestId> = [I, "next", TValue];
type TReturn<I extends TRequestId = TRequestId> = [I, "return", TValue];
type TThrow<I extends TRequestId = TRequestId> = [I, "throw", TError];
type TSuccessRequest<I extends TRequestId = TRequestId> = TNext<I> | TReturn<I>;
type TAbruptRequest<I extends TRequestId = TRequestId> = TReturn<I> | TThrow<I>;
type TRequest<I extends TRequestId = TRequestId> = TNext<I> | TAbruptRequest<I>;
type TReturned = ["return", TValue];
type TThrown = ["throw", TError];
type TCompletion = TReturned | TThrown;
type TYieldValue = "first" | "second" | "cleanup";
type TFirstOutcome<I extends TRequestId = TRequestId> = [I, "fulfilled", "first", false];
type TSecondOutcome<I extends TRequestId = TRequestId> = [I, "fulfilled", "second", false];
type TCleanupOutcome<I extends TRequestId = TRequestId> = [I, "fulfilled", "cleanup", false];
type TYieldOutcome<I extends TRequestId = TRequestId> = TFirstOutcome<I> | TSecondOutcome<I> | TCleanupOutcome<I>;
type TReturnOutcome<I extends TRequestId = TRequestId> = [I, "fulfilled", TValue, true];
type TThrowOutcome<I extends TRequestId = TRequestId> = [I, "rejected", TError];
type TTerminalOutcome<I extends TRequestId = TRequestId> = TReturnOutcome<I> | TThrowOutcome<I>;
type TOutcome<I extends TRequestId = TRequestId> = TYieldOutcome<I> | TTerminalOutcome<I>;
type TStart = ["start"];
type TFirst = ["first"];
type TSecond = ["second"];
type TFinally = ["finally", TCompletion];
type TDone = ["done"];
type TBodyPhase = TFirst | TSecond;
type TResumablePhase = TBodyPhase | TFinally;
type TAfterStartPhase = TResumablePhase | TDone;
type TIdlePhase = TStart | TAfterStartPhase;
type TYieldFirst<I extends TRequestId = TRequestId> = ["yield-first", I];
type TYieldSecond<I extends TRequestId = TRequestId> = ["yield-second", I];
type TYieldFinally<I extends TRequestId = TRequestId> = ["yield-finally", I, TCompletion];
type TTerminal<I extends TRequestId = TRequestId> = ["terminal", TTerminalOutcome<I>];
type TAwaitFinally<I extends TRequestId = TRequestId> = ["await-finally", I, TValue];
type TEndPhase<I extends TRequestId = TRequestId> = TTerminal<I> | TAwaitFinally<I>;
type TAfterSecondPhase<I extends TRequestId = TRequestId> = TYieldFinally<I> | TEndPhase<I>;
type TAfterFirstPhase<I extends TRequestId = TRequestId> = TYieldSecond<I> | TAfterSecondPhase<I>;
type TActivePhase<I extends TRequestId = TRequestId> = TYieldFirst<I> | TAfterFirstPhase<I>;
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
type TRequestList<I extends TRequestId = TRequestId> = TList<TRequest<I>>;
type TRequestCons<I extends TRequestId = TRequestId> = TCons<TRequest<I>>;
type TTraceList = TList<TTrace>;
type TOutcomeList<I extends TRequestId = TRequestId> = TList<TOutcome<I>>;
type TIdleStartState<L extends TTraceList = TTraceList> = ["idle", TStart, L];
type TIdleFirstState<L extends TTraceList = TTraceList> = ["idle", TFirst, L];
type TIdleSecondState<L extends TTraceList = TTraceList> = ["idle", TSecond, L];
type TIdleFinallyState<L extends TTraceList = TTraceList> = ["idle", TFinally, L];
type TIdleDoneState<L extends TTraceList = TTraceList> = ["idle", TDone, L];
type TIdleState<L extends TTraceList = TTraceList> = TIdleStartState<L> | TIdleFirstState<L> | TIdleSecondState<L> |
    TIdleFinallyState<L> | TIdleDoneState<L>;
type TActiveState<I extends TRequestId = TRequestId, L extends TTraceList = TTraceList> = ["active", TActivePhase<I>, TRequestList<I>, L];
type TImmediateState<I extends TRequestId = TRequestId> = ["active", TActivePhase<I>, TNil, TTraceList];
type TState<I extends TRequestId = TRequestId, L extends TTraceList = TTraceList> = TIdleState<L> | TActiveState<I, L>;
type TInitial = ["idle", TStart, TNil];
type TSettledFirst<I extends TRequestId = TRequestId> = [TIdleFirstState, TFirstOutcome<I>];
type TSettledSecond<I extends TRequestId = TRequestId> = [TIdleSecondState, TSecondOutcome<I>];
type TSettledFinally<I extends TRequestId = TRequestId> = [TIdleFinallyState, TCleanupOutcome<I>];
type TSettledDone<I extends TRequestId = TRequestId> = [TIdleDoneState, TTerminalOutcome<I>];
type TSettled<I extends TRequestId = TRequestId> = TSettledFirst<I> | TSettledSecond<I> | TSettledFinally<I> |
    TSettledDone<I>;
type TDrained<I extends TRequestId = TRequestId> = [TIdleState, TOutcomeList<I>];

type TAppendArgs<V extends TListItem> = [TList<V>, V];
type TAppend = <V extends TListItem>(...args: TAppendArgs<V>) => TList<V>;
type TRequestTrace<I extends TRequestId = TRequestId> = [TRequest<I>, TTraceList];
type TRequestStage = <I extends TRequestId>(...args: TRequestTrace<I>) => TImmediateState<I>;
type TSuccessTrace<I extends TRequestId = TRequestId> = [TSuccessRequest<I>, TTraceList];
type TCompletedSuccess = <I extends TRequestId>(...args: TSuccessTrace<I>) => TImmediateState<I>;
type TNextTrace<I extends TRequestId = TRequestId> = [TNext<I>, TTraceList];
type TBeginNext = <I extends TRequestId>(...args: TNextTrace<I>) => TImmediateState<I>;
type TFinallyYieldArgs<I extends TRequestId = TRequestId> = [I, TCompletion, TTraceList];
type TFinallyYield = <I extends TRequestId>(...args: TFinallyYieldArgs<I>) => TImmediateState<I>;
type TBodyNextArgs<I extends TRequestId = TRequestId> = [TBodyPhase, TNext<I>, TTraceList];
type TBodyNext = <I extends TRequestId>(...args: TBodyNextArgs<I>) => TImmediateState<I>;
type TBodyAbruptArgs<I extends TRequestId = TRequestId> = [TAbruptRequest<I>, TTraceList];
type TBodyAbrupt = <I extends TRequestId>(...args: TBodyAbruptArgs<I>) => TImmediateState<I>;
type TBodyRequestArgs<I extends TRequestId = TRequestId> = [TBodyPhase, TRequest<I>, TTraceList];
type TBodyRequest = <I extends TRequestId>(...args: TBodyRequestArgs<I>) => TImmediateState<I>;
type TFinallyNextArgs<I extends TRequestId = TRequestId> = [TCompletion, TNext<I>, TTraceList];
type TFinallyNext = <I extends TRequestId>(...args: TFinallyNextArgs<I>) => TImmediateState<I>;
type TFinallyRequestArgs<I extends TRequestId = TRequestId> = [TCompletion, TRequest<I>, TTraceList];
type TFinallyRequest = <I extends TRequestId>(...args: TFinallyRequestArgs<I>) => TImmediateState<I>;
type TResumableArgs<I extends TRequestId = TRequestId> = [TResumablePhase, TRequest<I>, TTraceList];
type TResumable = <I extends TRequestId>(...args: TResumableArgs<I>) => TImmediateState<I>;
type TAfterStartArgs<I extends TRequestId = TRequestId> = [TAfterStartPhase, TRequest<I>, TTraceList];
type TAfterStart = <I extends TRequestId>(...args: TAfterStartArgs<I>) => TImmediateState<I>;
type TEnqueueIdleArgs<I extends TRequestId = TRequestId> = [TIdleState, TRequest<I>];
type TEnqueueIdle = <I extends TRequestId>(...args: TEnqueueIdleArgs<I>) => TImmediateState<I>;
type TEnqueueActiveArgs<I extends TRequestId = TRequestId> = [TActiveState<I>, TRequest<I>];
type TEnqueueActive = <I extends TRequestId>(...args: TEnqueueActiveArgs<I>) => TActiveState<I>;
type TEnqueueArgs<I extends TRequestId = TRequestId> = [TState<I>, TRequest<I>];
type TEnqueue = <I extends TRequestId>(...args: TEnqueueArgs<I>) => TActiveState<I>;
type TSettleEndArgs<I extends TRequestId = TRequestId> = [TEndPhase<I>, TTraceList];
type TSettleEnd = <I extends TRequestId>(...args: TSettleEndArgs<I>) => TSettled<I>;
type TSettleAwaitArgs<I extends TRequestId = TRequestId> = [TAwaitFinally<I>, TTraceList];
type TSettleAwait = <I extends TRequestId>(...args: TSettleAwaitArgs<I>) => TSettledFinally<I>;
type TSettleAfterSecondArgs<I extends TRequestId = TRequestId> = [TAfterSecondPhase<I>, TTraceList];
type TSettleAfterSecond = <I extends TRequestId>(...args: TSettleAfterSecondArgs<I>) => TSettled<I>;
type TSettleAfterFirstArgs<I extends TRequestId = TRequestId> = [TAfterFirstPhase<I>, TTraceList];
type TSettleAfterFirst = <I extends TRequestId>(...args: TSettleAfterFirstArgs<I>) => TSettled<I>;
type TSettleArgs<I extends TRequestId = TRequestId> = [TActivePhase<I>, TTraceList];
type TSettle = <I extends TRequestId>(...args: TSettleArgs<I>) => TSettled<I>;
type TDrainConsArgs<I extends TRequestId = TRequestId> = [TRequestCons<I>, TIdleState, TOutcomeList<I>];
type TDrainCons = <I extends TRequestId>(...args: TDrainConsArgs<I>) => TDrained<I>;
type TDrainActiveArgs<I extends TRequestId = TRequestId> = [TActiveState<I>, TOutcomeList<I>];
type TDrainActive = <I extends TRequestId>(...args: TDrainActiveArgs<I>) => TDrained<I>;
type TDrainArgs<I extends TRequestId = TRequestId> = [TState<I>, TOutcomeList<I>];
type TDrain = <I extends TRequestId>(...args: TDrainArgs<I>) => TDrained<I>;
type TTraceOfArgs<L extends TTraceList> = [TState<TRequestId, L>];
type TTraceOf = <L extends TTraceList>(...args: TTraceOfArgs<L>) => L;

type TSettleFirstArgs<I extends TRequestId> = [TYieldFirst<I>, TTraceList];
type TSettleFirst = <I extends TRequestId>(...args: TSettleFirstArgs<I>) => TSettledFirst<I>;
type TSettleSecondArgs<I extends TRequestId> = [TYieldSecond<I>, TTraceList];
type TSettleSecond = <I extends TRequestId>(...args: TSettleSecondArgs<I>) => TSettledSecond<I>;
type TSettleFinallyArgs<I extends TRequestId> = [TYieldFinally<I>, TTraceList];
type TSettleFinally = <I extends TRequestId>(...args: TSettleFinallyArgs<I>) => TSettledFinally<I>;

export type {
    TSettleFirst, TSettleSecond, TSettleFinally,
    TFinallyNextArgs, TEnqueueActiveArgs, TDrainConsArgs, TDrainActiveArgs,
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
