import type {
    TValue, TError, TRequestId, TRequest, TYieldOutcome, TIdleState,
    TSettled as TChildSettled,
} from "../child/generator.types.ts";

type TOperator = "delegate" | "consume";
type TPolicy = "continue" | "break" | "body-return" | "body-throw";
type TAdapter = "child51" | "reject-return";
type TArity = "zero" | "one";
type TWrapperError = TError | "close-failure";
type TAfterOutcome = [TRequestId, "fulfilled", "after", false];
type TTerminalOutcome = [TRequestId, "fulfilled", TValue | "wrapper-return", true]
    | [TRequestId, "rejected", TWrapperError];
type TWrapperOutcome = TYieldOutcome | TAfterOutcome | TTerminalOutcome;
type TReply = TChildSettled | [TIdleState, [TRequestId, "rejected", "close-failure"]];
type TEvent = ["wrapper-start", TOperator]
    | ["protocol", "next" | "return" | "throw", TValue | TError, TArity]
    | ["after-delegate", TValue]
    | ["consumer-yield", TValue]
    | ["consumer-resume", TValue]
    | ["body-action", TPolicy]
    | ["after-consume"] | ["wrapper-end"];
type TEvents = ["nil"] | ["cons", TEvent, TEvents];
type TStart = ["start", TOperator, TPolicy, TAdapter, TIdleState, TEvents];
type TDelegating = ["delegating", TAdapter, TIdleState, TEvents];
type TConsuming = ["consuming", TPolicy, TAdapter, TIdleState, TEvents];
type TAfter = ["after", TIdleState, TEvents];
type TDone = ["done", TIdleState, TEvents];
type TState = TStart | TDelegating | TConsuming | TAfter | TDone;
type TCloseCompletion = ["break"] | ["return", TValue] | ["throw", TError];
type TDelegateContinuation = ["delegate-next", TAdapter, TEvents]
    | ["delegate-return", TAdapter, TEvents];
type TConsumeContinuation = ["consume-next", TPolicy, TAdapter, TEvents];
type TCloseContinuation = ["close", TCloseCompletion, TEvents];
type TContinuation = TDelegateContinuation | TConsumeContinuation | TCloseContinuation;
type TChildPlan = ["child", TIdleState, TRequest, TArity, TAdapter, TContinuation];
type TSettled = ["settled", TDelegating, TYieldOutcome]
    | ["settled", TConsuming, TYieldOutcome]
    | ["settled", TAfter, TAfterOutcome]
    | ["settled", TDone, TTerminalOutcome];
type TPlan = TChildPlan | TSettled;

type TAppend = (...args: [TEvents, TEvent]) => TEvents;
type TCreate = (...args: [TOperator, TPolicy, TAdapter, TIdleState]) => TStart;
type TFinish = (...args: [TIdleState, TEvents, TTerminalOutcome]) => TSettled;
type TCompleted = (...args: [TIdleState, TEvents, TRequest]) => TSettled;
type TDelegateRequest = (...args: [TIdleState, TRequest, TAdapter, TEvents]) => TChildPlan;
type TConsumeRequest = (...args: [TIdleState, TRequestId, TPolicy, TAdapter, TEvents]) => TChildPlan;
type TCloseRequest = (...args: [TIdleState, TRequestId, TCloseCompletion, TAdapter, TEvents]) => TChildPlan;
type TStartRequest = (...args: [TStart, TRequest]) => TPlan;
type TConsumerNext = (...args: [TConsuming, TRequestId, TValue]) => TPlan;
type TConsumerRequest = (...args: [TConsuming, TRequest]) => TPlan;
type TAfterRequest = (...args: [TAfter, TRequest]) => TSettled;
type TRequestWrapper = (...args: [TState, TRequest]) => TPlan;
type TInvokeChild = (...args: [TChildPlan]) => TReply;
type TDelegateResume = (...args: [TDelegateContinuation, TReply]) => TSettled;
type TConsumeResume = (...args: [TConsumeContinuation, TReply]) => TSettled;
type TCloseResume = (...args: [TCloseContinuation, TReply]) => TSettled;
type TResume = (...args: [TContinuation, TReply]) => TSettled;
type TView = (...args: [TState]) => [TIdleState, TEvents];

export type {
    TOperator, TPolicy, TAdapter, TArity, TWrapperOutcome, TReply,
    TEvents, TStart, TState, TChildPlan, TPlan, TSettled, TContinuation,
    TAppend, TCreate, TFinish, TCompleted, TDelegateRequest, TConsumeRequest,
    TCloseRequest, TStartRequest, TConsumerNext, TConsumerRequest,
    TAfterRequest, TRequestWrapper, TInvokeChild, TDelegateResume,
    TConsumeResume, TCloseResume, TResume, TView,
};
