type TValue = "undefined" | "next-a" | "next-b" | "stop-a" | "stop-b" |
    "first" | "second" | "cleanup" | "body-return";
type TError = "boom-a" | "boom-b";
type TRequestId = "q0" | "q1" | "q2" | "q3" | "q4" | "q5" | "q6";
type TNext<I extends TRequestId> = [I, "next", TValue];
type TReturn<I extends TRequestId> = [I, "return", TValue];
type TThrow<I extends TRequestId> = [I, "throw", TError];
type TSuccessRequest<I extends TRequestId> = TNext<I> | TReturn<I>;
type TAbruptRequest<I extends TRequestId> = TReturn<I> | TThrow<I>;
type TRequest<I extends TRequestId> = TNext<I> | TAbruptRequest<I>;
type TReturned = ["return", TValue];
type TThrown = ["throw", TError];
type TCompletion = TReturned | TThrown;
type TYieldValue = "first" | "second" | "cleanup";
type TFirstOutcome<I extends TRequestId> = [I, "fulfilled", "first", false];
type TSecondOutcome<I extends TRequestId> = [I, "fulfilled", "second", false];
type TCleanupOutcome<I extends TRequestId> = [I, "fulfilled", "cleanup", false];
type TYieldOutcome<I extends TRequestId> = TFirstOutcome<I> |
    TSecondOutcome<I> | TCleanupOutcome<I>;
type TReturnOutcome<I extends TRequestId> = [I, "fulfilled", TValue, true];
type TThrowOutcome<I extends TRequestId> = [I, "rejected", TError];
type TTerminalOutcome<I extends TRequestId> = TReturnOutcome<I> |
    TThrowOutcome<I>;
type TOutcome<I extends TRequestId> = TYieldOutcome<I> | TTerminalOutcome<I>;
type TStart = ["start"];
type TFirst = ["first"];
type TSecond = ["second"];
type TFinally = ["finally", TCompletion];
type TDone = ["done"];
type TBodyPhase = TFirst | TSecond;
type TResumablePhase = TBodyPhase | TFinally;
type TAfterStartPhase = TResumablePhase | TDone;
type TIdlePhase = TStart | TAfterStartPhase;
type TYieldFirst<I extends TRequestId> = ["yield-first", I];
type TYieldSecond<I extends TRequestId> = ["yield-second", I];
type TYieldFinally<I extends TRequestId> = ["yield-finally", I, TCompletion];
type TTerminalSuccess<I extends TRequestId> = ["terminal-success", I, TValue];
type TTerminalFailure<I extends TRequestId> = ["terminal-failure", I, TError];
type TTerminal<I extends TRequestId> = TTerminalSuccess<I> |
    TTerminalFailure<I>;
type TAwaitFinally<I extends TRequestId> = ["await-finally", I, TValue];
type TEndPhase<I extends TRequestId> = TTerminal<I> | TAwaitFinally<I>;
type TAfterSecondPhase<I extends TRequestId> = TYieldFinally<I> | TEndPhase<I>;
type TAfterFirstPhase<I extends TRequestId> = TYieldSecond<I> |
    TAfterSecondPhase<I>;
type TActivePhase<I extends TRequestId> = TYieldFirst<I> | TAfterFirstPhase<I>;
type TYieldTrace = ["yield", TYieldValue];
type TResumeTrace = ["resume", TValue];
type TBodyEndTrace = ["body-end"];
type TFinallyEnterTrace = ["finally-enter"];
type TFinallyExitTrace = ["finally-exit"];
type TTrace = TStart | TYieldTrace | TResumeTrace | TBodyEndTrace |
    TFinallyEnterTrace | TFinallyExitTrace;
type TListItem = TRequest<TRequestId> | TTrace | TOutcome<TRequestId>;
type TNil = ["nil"];
type TCons<V extends TListItem> = ["cons", V, TList<V>];
type TList<V extends TListItem> = TNil | TCons<V>;
type TRequestList<I extends TRequestId> = TList<TRequest<I>>;
type TRequestCons<I extends TRequestId> = TCons<TRequest<I>>;
type TTraceList = TList<TTrace>;
type TOutcomeList<I extends TRequestId> = TList<TOutcome<I>>;
type TIdleStartState<L extends TTraceList> = ["idle", TStart, L];
type TIdleFirstState<L extends TTraceList> = ["idle", TFirst, L];
type TIdleSecondState<L extends TTraceList> = ["idle", TSecond, L];
type TIdleFinallyState<L extends TTraceList> = ["idle", TFinally, L];
type TIdleDoneState<L extends TTraceList> = ["idle", TDone, L];
type TIdleState<L extends TTraceList> = TIdleStartState<L> |
    TIdleFirstState<L> | TIdleSecondState<L> |
    TIdleFinallyState<L> | TIdleDoneState<L>;
type TActiveState<I extends TRequestId, L extends TTraceList> = ["active",
    TActivePhase<I>, TRequestList<I>, L];
type TImmediateForPhase<P extends TActivePhase<TRequestId>> = [
    "active", P, TNil, TTraceList,
];
type TImmediateState<I extends TRequestId> =
    TImmediateForPhase<TActivePhase<I>>;
type TStartResult<I extends TRequestId> = TYieldFirst<I> | TTerminal<I>;
type TBodyNextResult<I extends TRequestId> = TYieldSecond<I> |
    TAwaitFinally<I>;
type TBodyAbruptResult<I extends TRequestId> = TAwaitFinally<I> |
    TYieldFinally<I>;
type TBodyResult<I extends TRequestId> = TBodyNextResult<I> |
    TYieldFinally<I>;
type TResumableResult<I extends TRequestId> = TBodyResult<I> | TTerminal<I>;
type TState<I extends TRequestId, L extends TTraceList> = TIdleState<L> |
    TActiveState<I, L>;
type TInitial = ["idle", TStart, TNil];
type TSettledFirst<I extends TRequestId> = [TIdleFirstState<TTraceList>,
    TFirstOutcome<I>];
type TSettledSecond<I extends TRequestId> = [TIdleSecondState<TTraceList>,
    TSecondOutcome<I>];
type TSettledFinally<I extends TRequestId> = [TIdleFinallyState<TTraceList>,
    TCleanupOutcome<I>];
type TSettledDone<I extends TRequestId> = [TIdleDoneState<TTraceList>,
    TTerminalOutcome<I>];
type TSettledEnd<I extends TRequestId> = TSettledFinally<I> | TSettledDone<I>;
type TSettledAfterFirst<I extends TRequestId> = TSettledSecond<I> |
    TSettledEnd<I>;
type TSettled<I extends TRequestId> = TSettledFirst<I> |
    TSettledAfterFirst<I>;
type TDrained<I extends TRequestId> = [TIdleState<TTraceList>, TOutcomeList<I>];

type TAppendArgs<V extends TListItem> = [TList<V>, V];
type TAppend = <V extends TListItem>(...args: TAppendArgs<V>) => TList<V>;
type TRequestTrace<I extends TRequestId> = [TRequest<I>, TTraceList];
type TCompleted = <I extends TRequestId>(
    ...args: TRequestTrace<I>
) => TImmediateForPhase<TTerminal<I>>;
type TStartRequest = <I extends TRequestId>(
    ...args: TRequestTrace<I>
) => TImmediateForPhase<TStartResult<I>>;
type TSuccessTrace<I extends TRequestId> = [TSuccessRequest<I>, TTraceList];
type TCompletedSuccess = <I extends TRequestId>(
    ...args: TSuccessTrace<I>
) => TImmediateForPhase<TTerminalSuccess<I>>;
type TNextTrace<I extends TRequestId> = [TNext<I>, TTraceList];
type TBeginNext = <I extends TRequestId>(
    ...args: TNextTrace<I>
) => TImmediateForPhase<TYieldFirst<I>>;
type TFinallyYieldArgs<I extends TRequestId> = [I, TCompletion, TTraceList];
type TFinallyYield = <I extends TRequestId>(
    ...args: TFinallyYieldArgs<I>
) => TImmediateForPhase<TYieldFinally<I>>;
type TBodyNextArgs<I extends TRequestId> = [TBodyPhase, TNext<I>, TTraceList];
type TBodyNext = <I extends TRequestId>(
    ...args: TBodyNextArgs<I>
) => TImmediateForPhase<TBodyNextResult<I>>;
type TBodyAbruptArgs<I extends TRequestId> = [TAbruptRequest<I>, TTraceList];
type TBodyAbrupt = <I extends TRequestId>(
    ...args: TBodyAbruptArgs<I>
) => TImmediateForPhase<TBodyAbruptResult<I>>;
type TBodyRequestArgs<I extends TRequestId> = [TBodyPhase, TRequest<I>,
    TTraceList];
type TBodyRequest = <I extends TRequestId>(
    ...args: TBodyRequestArgs<I>
) => TImmediateForPhase<TBodyResult<I>>;
type TFinallyNextArgs<I extends TRequestId> = [TCompletion, TNext<I>,
    TTraceList];
type TFinallyNext = <I extends TRequestId>(
    ...args: TFinallyNextArgs<I>
) => TImmediateForPhase<TTerminal<I>>;
type TFinallyRequestArgs<I extends TRequestId> = [TCompletion, TRequest<I>,
    TTraceList];
type TFinallyRequest = <I extends TRequestId>(
    ...args: TFinallyRequestArgs<I>
) => TImmediateForPhase<TTerminal<I>>;
type TResumableArgs<I extends TRequestId> = [TResumablePhase, TRequest<I>,
    TTraceList];
type TResumable = <I extends TRequestId>(
    ...args: TResumableArgs<I>
) => TImmediateForPhase<TResumableResult<I>>;
type TAfterStartArgs<I extends TRequestId> = [TAfterStartPhase, TRequest<I>,
    TTraceList];
type TAfterStart = <I extends TRequestId>(
    ...args: TAfterStartArgs<I>
) => TImmediateForPhase<TResumableResult<I>>;
type TEnqueueIdleArgs<I extends TRequestId> = [TIdleState<TTraceList>,
    TRequest<I>];
type TEnqueueIdle = <I extends TRequestId>(
    ...args: TEnqueueIdleArgs<I>
) => TImmediateState<I>;
type TEnqueueActiveArgs<I extends TRequestId> = [TActiveState<I,
    TTraceList>, TRequest<I>];
type TEnqueueActive = <I extends TRequestId>(
    ...args: TEnqueueActiveArgs<I>
) => TActiveState<I, TTraceList>;
type TEnqueueArgs<I extends TRequestId> = [TState<I, TTraceList>, TRequest<I>];
type TEnqueue = <I extends TRequestId>(
    ...args: TEnqueueArgs<I>
) => TActiveState<I, TTraceList>;
type TSettleEndArgs<I extends TRequestId> = [TEndPhase<I>, TTraceList];
type TSettleEnd = <I extends TRequestId>(
    ...args: TSettleEndArgs<I>
) => TSettledEnd<I>;
type TSettleAwaitArgs<I extends TRequestId> = [TAwaitFinally<I>, TTraceList];
type TSettleAwait = <I extends TRequestId>(
    ...args: TSettleAwaitArgs<I>
) => TSettledFinally<I>;
type TSettleAfterSecondArgs<I extends TRequestId> = [TAfterSecondPhase<I>,
    TTraceList];
type TSettleAfterSecond = <I extends TRequestId>(
    ...args: TSettleAfterSecondArgs<I>
) => TSettledEnd<I>;
type TSettleAfterFirstArgs<I extends TRequestId> = [TAfterFirstPhase<I>,
    TTraceList];
type TSettleAfterFirst = <I extends TRequestId>(
    ...args: TSettleAfterFirstArgs<I>
) => TSettledAfterFirst<I>;
type TSettleArgs<I extends TRequestId> = [TActivePhase<I>, TTraceList];
type TSettle = <I extends TRequestId>(
    ...args: TSettleArgs<I>
) => TSettled<I>;
type TDrainConsArgs<I extends TRequestId> = [TRequestCons<I>,
    TIdleState<TTraceList>, TOutcomeList<I>];
type TDrainCons = <I extends TRequestId>(
    ...args: TDrainConsArgs<I>
) => TDrained<I>;
type TDrainActiveArgs<I extends TRequestId> = [TActiveState<I, TTraceList>,
    TOutcomeList<I>];
type TDrainActive = <I extends TRequestId>(
    ...args: TDrainActiveArgs<I>
) => TDrained<I>;
type TDrainArgs<I extends TRequestId> = [TState<I, TTraceList>,
    TOutcomeList<I>];
type TDrain = <I extends TRequestId>(
    ...args: TDrainArgs<I>
) => TDrained<I>;
type TTraceOfArgs<L extends TTraceList> = [TState<TRequestId, L>];
type TTraceOf = <L extends TTraceList>(...args: TTraceOfArgs<L>) => L;

type TSettleFirstArgs<I extends TRequestId> = [TYieldFirst<I>, TTraceList];
type TSettleFirst = <I extends TRequestId>(
    ...args: TSettleFirstArgs<I>
) => TSettledFirst<I>;
type TSettleSecondArgs<I extends TRequestId> = [TYieldSecond<I>, TTraceList];
type TSettleSecond = <I extends TRequestId>(
    ...args: TSettleSecondArgs<I>
) => TSettledSecond<I>;
type TSettleFinallyArgs<I extends TRequestId> = [TYieldFinally<I>, TTraceList];
type TSettleFinally = <I extends TRequestId>(
    ...args: TSettleFinallyArgs<I>
) => TSettledFinally<I>;

type TResumeFirst = <I extends TRequestId>(
    ...args: TNextTrace<I>
) => TImmediateForPhase<TYieldSecond<I>>;
type TResumeSecond = <I extends TRequestId>(
    ...args: TNextTrace<I>
) => TImmediateForPhase<TAwaitFinally<I>>;
type TSettleTerminalArgs<I extends TRequestId> = [TTerminal<I>, TTraceList];
type TSettleTerminal = <I extends TRequestId>(
    ...args: TSettleTerminalArgs<I>
) => TSettledDone<I>;

type TLinkArgs<V extends TListItem> = [V, TList<V>];
type TLink = <V extends TListItem>(...args: TLinkArgs<V>) => TCons<V>;

export type {
    TLink,
    TTerminal, TResumeFirst, TResumeSecond, TSettleTerminal,
    TSettleFirst, TSettleSecond, TSettleFinally,
    TFinallyNextArgs, TEnqueueActiveArgs, TDrainConsArgs, TDrainActiveArgs,
    TValue, TError, TRequestId, TNext, TReturn, TThrow, TRequest,
    TCompletion, TYieldOutcome, TTerminalOutcome, TOutcome, TTrace,
    TListItem, TNil, TList, TRequestList, TTraceList, TOutcomeList,
    TIdlePhase, TActivePhase, TIdleState, TActiveState, TImmediateState,
    TState, TInitial,
    TSettled, TDrained, TAppend, TCompleted, TStartRequest, TCompletedSuccess,
    TBeginNext, TFinallyYield, TBodyNext, TBodyAbrupt, TBodyRequest,
    TFinallyNext, TFinallyRequest, TResumable, TAfterStart, TEnqueueIdle,
    TEnqueueActive, TEnqueue, TSettleAwait, TSettleEnd,
    TSettleAfterSecond, TSettleAfterFirst, TSettle, TDrainCons,
    TDrainActive, TDrain, TTraceOf,
};
