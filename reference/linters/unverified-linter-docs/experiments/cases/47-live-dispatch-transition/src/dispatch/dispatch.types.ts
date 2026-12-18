type TListener = "A" | "B" | "C";
type TEvent = "outer" | "inner" | "deep";
type TCode = "r0" | "r1" | "r2" | "r3";
type TList<T> = readonly ["nil"] | readonly ["cons", T, TList<T>];
type TNat = readonly ["zero"] | readonly ["succ", TNat];
type TAction =
    | readonly ["add", TListener]
    | readonly ["delete", TListener]
    | readonly ["dispatch", TEvent];
type TRule = readonly [TCode, TListener, TEvent, TList<TAction>];
type TScenario = readonly [TList<TListener>, TList<TRule>, TEvent];
type TSlot = readonly [TListener, boolean];
type TSlotResult = readonly ["end"] | readonly ["found", TSlot];
type TRuleResult = readonly ["none"] | readonly ["found", TRule];
type TDispatchFrame = readonly ["dispatch", TEvent, TNat];
type TCallbackFrame = readonly [
    "callback", TEvent, TListener, TCode, TList<TAction>,
];
type TFrame = TDispatchFrame | TCallbackFrame;
type TTrace =
    | readonly ["enter", TEvent]
    | readonly ["leave", TEvent]
    | readonly ["visit", TEvent, TListener]
    | readonly ["add", TListener]
    | readonly ["delete", TListener];
type TState = readonly [
    TList<TSlot>,
    TList<TFrame>,
    TList<TCode>,
    TList<TTrace>,
];
type TTransition = readonly ["done", TState] | readonly ["step", TState];

export type {
    TListener, TEvent, TCode, TList, TNat, TAction, TRule, TScenario,
    TSlot, TSlotResult, TRuleResult, TDispatchFrame, TCallbackFrame,
    TFrame, TTrace, TState, TTransition,
};
