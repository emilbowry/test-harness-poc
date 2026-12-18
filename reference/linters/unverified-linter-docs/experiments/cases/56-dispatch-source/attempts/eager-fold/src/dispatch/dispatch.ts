import type {
    TBoolean, TNat, TState, TList, TSlot, TSlotResult, TRuleResult,
    TTrace, TDispatchState,
    TCallbackState, TAppend, TEither, TContains, TSlotActive, TActive,
    TUpdateSlots, TRemoveSlot, TSeed, TPredecessor, TChooseSlot, TAt,
    TUnused, TMatchesEvent, TMatchesRule, TChooseRule, TSelect, TBegin,
    TVisit, TAddState, TDeleteState, TDispatchStateStage, TAfterAdd,
    TActionStage, TResumeCallback, TResumeDispatch, TVisitActive,
    TResume, TStep,
} from "./dispatch.types.ts";

const append: TAppend = (...args) => args[0][0] === "nil"
    ? ["cons", args[1], ["nil"]]
    : ["cons", args[0][1], append(args[0][2], args[1])];

const either: TEither = (...args) => args[0] ? true : args[1];

const contains: TContains = (...args) => {
    if (args[0][0] === "nil") return false;
    const remaining: TBoolean = contains(args[0][2], args[1]);
    const equal: TBoolean = args[0][1] === args[1];
    return either(equal, remaining);
};

const slotActive: TSlotActive = (...args) => args[0][0] === args[1]
    ? args[0][1] : false;

const active: TActive = (...args) => {
    if (args[0][0] === "nil") return false;
    const remaining: TBoolean = active(args[0][2], args[1]);
    const found: TBoolean = slotActive(args[0][1], args[1]);
    return either(found, remaining);
};

const add: TUpdateSlots = (...args) => {
    const found: TBoolean = active(args[0], args[1]);
    return found ? args[0] : append(args[0], [args[1], true]);
};

const removeSlot: TRemoveSlot = (...args) => args[0][0] === args[1]
    ? [args[1], false] : args[0];

const remove: TUpdateSlots = (...args) => {
    if (args[0][0] === "nil") return args[0];
    const first: TSlot = removeSlot(args[0][1], args[1]);
    const remaining: TList<TSlot> = remove(args[0][2], args[1]);
    return ["cons", first, remaining];
};

const seed: TSeed = (...args) => {
    if (args[0][0] === "nil") return args[1];
    const slots: TList<TSlot> = add(args[1], args[0][1]);
    return seed(args[0][2], slots);
};

const predecessor: TPredecessor = (...args) => args[0][0] === "zero"
    ? args[0] : args[0][1];

const chooseSlot: TChooseSlot = (...args) => args[0][0] === "zero"
    ? ["found", args[1]] : args[2];

const at: TAt = (...args) => {
    if (args[0][0] === "nil") return ["end"];
    const cursor: TNat = predecessor(args[1]);
    const remaining: TSlotResult = at(args[0][2], cursor);
    return chooseSlot(args[1], args[0][1], remaining);
};

const unused: TUnused = (...args) => {
    const found: TBoolean = contains(args[1], args[0][0]);
    return found ? false : true;
};

const matchesEvent: TMatchesEvent = (...args) => args[0][2] === args[2]
    ? unused(args[0], args[1]) : false;

const matchesRule: TMatchesRule = (...args) => args[0][1] === args[2]
    ? matchesEvent(args[0], args[1], args[3]) : false;

const chooseRule: TChooseRule = (...args) => args[2]
    ? ["found", args[0]] : args[1];

const select: TSelect = (...args) => {
    if (args[0][0] === "nil") return ["none"];
    const remaining: TRuleResult = select(
        args[0][2], args[1], args[2], args[3],
    );
    const matched: TBoolean = matchesRule(
        args[0][1], args[1], args[2], args[3],
    );
    return chooseRule(args[0][1], remaining, matched);
};

const begin: TBegin = (...args) => {
    const slots: TList<TSlot> = seed(args[0][0], ["nil"]);
    return [slots, ["cons", ["dispatch", args[0][2], ["zero"]], ["nil"]],
        ["nil"], ["cons", ["enter", args[0][2]], ["nil"]]];
};

const visit: TVisit = (...args) => {
    const selected: TRuleResult = select(
        args[0][1], args[1][2], args[3], args[2],
    );
    const trace: TList<TTrace> = append(
        args[1][3], ["visit", args[2], args[3]],
    );
    return selected[0] === "none"
        ? [args[1][0], args[1][1], args[1][2], trace]
        : [args[1][0], ["cons", ["callback", args[2], args[3],
            selected[1][0], selected[1][3]], args[1][1]],
            ["cons", selected[1][0], args[1][2]], trace];
};

const addState: TAddState = (...args) => {
    const slots: TList<TSlot> = add(args[0][0], args[1][1]);
    const trace: TList<TTrace> = append(args[0][3], args[1]);
    return [slots, args[0][1], args[0][2], trace];
};

const deleteState: TDeleteState = (...args) => {
    const slots: TList<TSlot> = remove(args[0][0], args[1][1]);
    const trace: TList<TTrace> = append(args[0][3], args[1]);
    return [slots, args[0][1], args[0][2], trace];
};

const dispatchState: TDispatchStateStage = (...args) => {
    const trace: TList<TTrace> = append(args[0][3], ["enter", args[1][1]]);
    return [args[0][0],
        ["cons", ["dispatch", args[1][1], ["zero"]], args[0][1]],
        args[0][2], trace];
};

const afterAdd: TAfterAdd = (...args) => args[1][0] === "delete"
    ? deleteState(args[0], args[1]) : dispatchState(args[0], args[1]);

const action: TActionStage = (...args) => args[1][0] === "add"
    ? addState(args[0], args[1]) : afterAdd(args[0], args[1]);

const resumeCallback: TResumeCallback = (...args) => {
    if (args[1][4][0] === "nil") return [args[0], args[2], args[3], args[4]];
    const continued: TCallbackState = [args[0],
        ["cons", ["callback", args[1][1], args[1][2], args[1][3],
            args[1][4][2]], args[2]], args[3], args[4]];
    return action(continued, args[1][4][1]);
};

const visitActive: TVisitActive = (...args) => args[3][1]
    ? visit(args[0], args[1], args[2], args[3][0]) : args[1];

const resumeDispatch: TResumeDispatch = (...args) => {
    const found: TSlotResult = at(args[1], args[2][2]);
    if (found[0] === "end") {
        const trace: TList<TTrace> = append(args[5], ["leave", args[2][1]]);
        return [args[1], args[3], args[4], trace];
    }
    const advanced: TDispatchState = [args[1],
        ["cons", ["dispatch", args[2][1], ["succ", args[2][2]]], args[3]],
        args[4], args[5]];
    return visitActive(args[0], advanced, args[2][1], found[1]);
};

const resume: TResume = (...args) => args[2][1][0] === "dispatch"
    ? resumeDispatch(args[0], args[1], args[2][1], args[2][2], args[3], args[4])
    : resumeCallback(args[1], args[2][1], args[2][2], args[3], args[4]);

const step: TStep = (...args) => {
    if (args[1][1][0] === "nil") return ["done", [args[1][0],
        args[1][1], args[1][2], args[1][3]]];
    const state: TState = resume(
        args[0], args[1][0], args[1][1], args[1][2], args[1][3],
    );
    return ["step", state];
};

export { begin, step };
