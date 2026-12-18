type TListener = "A" | "B" | "C";
type TEvent = "outer" | "inner" | "deep";
type TCode = "r0" | "r1" | "r2" | "r3";
type TBoolean = false | true;
type TNil = ["nil"];
type TListItem = TListener | TCode | TAction | TRule | TSlot | TTrace;
type TCons<V extends TListItem> = ["cons", V, TList<V>];
type TList<V extends TListItem> = TNil | TCons<V>;
type TZero = ["zero"];
type TSuccessor = ["succ", TNat];
type TNat = TZero | TSuccessor;
type TAddAction = ["add", TListener];
type TDeleteAction = ["delete", TListener];
type TDispatchAction = ["dispatch", TEvent];
type TAction = TAddAction | TDeleteAction | TDispatchAction;
type TRule = [TCode, TListener, TEvent, TList<TAction>];
type TScenario = [TList<TListener>, TList<TRule>, TEvent];
type TSlot = [TListener, TBoolean];
type TEnd = ["end"];
type TFoundSlot = ["found", TSlot];
type TSlotResult = TEnd | TFoundSlot;
type TNone = ["none"];
type TFoundRule = ["found", TRule];
type TRuleResult = TNone | TFoundRule;
type TDispatchFrame = ["dispatch", TEvent, TNat];
type TCallbackFrameFor<A extends TList<TAction>> = ["callback", TEvent,
    TListener, TCode, A];
type TEmptyCallbackFrame = TCallbackFrameFor<TNil>;
type TPendingCallbackFrame = TCallbackFrameFor<TCons<TAction>>;
type TCallbackFrame = TCallbackFrameFor<TList<TAction>>;
type TFrame = TDispatchFrame | TCallbackFrame;
type TDispatchStack = ["cons", TDispatchFrame, TFrameStack];
type TCallbackStack = ["cons", TCallbackFrame, TFrameStack];
type TActiveStack = TDispatchStack | TCallbackStack;
type TFrameStack = TNil | TActiveStack;
type TEnterTrace = ["enter", TEvent];
type TLeaveTrace = ["leave", TEvent];
type TVisitTrace = ["visit", TEvent, TListener];
type TTrace = TEnterTrace | TLeaveTrace | TVisitTrace |
    TAddAction | TDeleteAction;
type TStateFor<S extends TFrameStack> = [TList<TSlot>, S,
    TList<TCode>, TList<TTrace>];
type TDoneState = TStateFor<TNil>;
type TDispatchState = TStateFor<TDispatchStack>;
type TCallbackState = TStateFor<TCallbackStack>;
type TActiveState = TStateFor<TActiveStack>;
type TState = TStateFor<TFrameStack>;
type TDoneTransition = ["done", TDoneState];
type TStepTransition = ["step", TState];
type TTransition = TDoneTransition | TStepTransition;

type TAppendArgs<V extends TListItem> = [TList<V>, V];
type TAppend = <V extends TListItem>(...args: TAppendArgs<V>) => TCons<V>;
type TEitherArgs = [TBoolean, TBoolean];
type TEither = (...args: TEitherArgs) => TBoolean;
type TContainsArgs = [TList<TCode>, TCode];
type TContains = (...args: TContainsArgs) => TBoolean;
type TSlotActiveArgs = [TSlot, TListener];
type TSlotActive = (...args: TSlotActiveArgs) => TBoolean;
type TActiveArgs = [TList<TSlot>, TListener];
type TActive = (...args: TActiveArgs) => TBoolean;
type TUpdateSlots = (...args: TActiveArgs) => TList<TSlot>;
type TRemoveSlot = (...args: TSlotActiveArgs) => TSlot;
type TSeedArgs = [TList<TListener>, TList<TSlot>];
type TSeed = (...args: TSeedArgs) => TList<TSlot>;
type TPredecessorArgs = [TNat];
type TPredecessor = (...args: TPredecessorArgs) => TNat;
type TChooseSlotArgs = [TNat, TSlot, TSlotResult];
type TChooseSlot = (...args: TChooseSlotArgs) => TSlotResult;
type TAtArgs = [TList<TSlot>, TNat];
type TAt = (...args: TAtArgs) => TSlotResult;
type TUnusedArgs = [TRule, TList<TCode>];
type TUnused = (...args: TUnusedArgs) => TBoolean;
type TMatchesEventArgs = [TRule, TList<TCode>, TEvent];
type TMatchesEvent = (...args: TMatchesEventArgs) => TBoolean;
type TMatchesRuleArgs = [TRule, TList<TCode>, TListener, TEvent];
type TMatchesRule = (...args: TMatchesRuleArgs) => TBoolean;
type TChooseRuleArgs = [TRule, TRuleResult, TBoolean];
type TChooseRule = (...args: TChooseRuleArgs) => TRuleResult;
type TSelectArgs = [TList<TRule>, TList<TCode>, TListener, TEvent];
type TSelect = (...args: TSelectArgs) => TRuleResult;
type TBeginArgs = [TScenario];
type TBegin = (...args: TBeginArgs) => TDispatchState;
type TVisitArgs = [TScenario, TDispatchState, TEvent, TListener];
type TVisit = (...args: TVisitArgs) => TActiveState;
type TAddStateArgs = [TCallbackState, TAddAction];
type TAddState = (...args: TAddStateArgs) => TCallbackState;
type TDeleteStateArgs = [TCallbackState, TDeleteAction];
type TDeleteState = (...args: TDeleteStateArgs) => TCallbackState;
type TDispatchStateArgs = [TCallbackState, TDispatchAction];
type TDispatchStateStage = (...args: TDispatchStateArgs) => TDispatchState;
type TAfterAddAction = TDeleteAction | TDispatchAction;
type TAfterAddArgs = [TCallbackState, TAfterAddAction];
type TAfterAdd = (...args: TAfterAddArgs) => TActiveState;
type TActionArgs = [TCallbackState, TAction];
type TActionStage = (...args: TActionArgs) => TActiveState;
type TResumeCallbackArgs = [TList<TSlot>, TCallbackFrame, TFrameStack,
    TList<TCode>, TList<TTrace>];
type TResumeCallback = (...args: TResumeCallbackArgs) => TState;
type TResumeDispatchArgs = [TScenario, TList<TSlot>, TDispatchFrame,
    TFrameStack, TList<TCode>, TList<TTrace>];
type TResumeDispatch = (...args: TResumeDispatchArgs) => TState;
type TVisitActiveArgs = [TScenario, TDispatchState, TEvent, TSlot];
type TVisitActive = (...args: TVisitActiveArgs) => TActiveState;
type TResumeArgs = [TScenario, TList<TSlot>, TActiveStack,
    TList<TCode>, TList<TTrace>];
type TResume = (...args: TResumeArgs) => TState;
type TStepArgs = [TScenario, TState];
type TStep = (...args: TStepArgs) => TTransition;

export type {
    TListener, TEvent, TCode, TBoolean, TNil, TCons, TList, TNat, TAction, TRule,
    TScenario, TSlot, TSlotResult, TRuleResult, TDispatchFrame,
    TEmptyCallbackFrame, TPendingCallbackFrame, TCallbackFrame, TFrame,
    TFrameStack, TDispatchStack, TCallbackStack, TActiveStack, TTrace,
    TDoneState, TDispatchState, TCallbackState, TActiveState, TState,
    TDoneTransition, TStepTransition, TTransition,
    TAppend, TEither, TContains, TSlotActive, TActive, TUpdateSlots,
    TRemoveSlot, TSeed, TPredecessor, TChooseSlot, TAt, TUnused,
    TMatchesEvent, TMatchesRule, TChooseRule, TSelect, TBegin, TVisit,
    TAddState, TDeleteState, TDispatchStateStage, TAfterAdd, TActionStage,
    TResumeCallback, TResumeDispatch, TVisitActive, TResume, TStep,
};
