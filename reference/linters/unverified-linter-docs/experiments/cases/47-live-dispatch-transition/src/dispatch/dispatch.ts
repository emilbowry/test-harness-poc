import type {
    TListener, TEvent, TCode, TList, TNat, TAction, TRule, TScenario,
    TSlot, TSlotResult, TRuleResult, TDispatchFrame, TCallbackFrame,
    TFrame, TTrace, TState, TTransition,
} from "./dispatch.types.ts";

const append = <T>(list: TList<T>, value: T): TList<T> =>
    list[0] === "nil"
        ? ["cons", value, ["nil"]]
        : ["cons", list[1], append(list[2], value)];

const contains = (list: TList<TCode>, code: TCode): boolean =>
    list[0] === "cons" &&
        (list[1] === code || contains(list[2], code));

const active = (slots: TList<TSlot>, listener: TListener): boolean =>
    slots[0] === "cons" &&
        ((slots[1][0] === listener && slots[1][1]) ||
            active(slots[2], listener));

const add = (slots: TList<TSlot>, listener: TListener): TList<TSlot> =>
    active(slots, listener) ? slots : append(slots, [listener, true]);

const remove = (
    slots: TList<TSlot>,
    listener: TListener,
): TList<TSlot> => slots[0] === "nil"
    ? slots
    : [
        "cons",
        slots[1][0] === listener ? [listener, false] : slots[1],
        remove(slots[2], listener),
    ];

const seed = (
    listeners: TList<TListener>,
    slots: TList<TSlot>,
): TList<TSlot> => listeners[0] === "nil"
    ? slots
    : seed(listeners[2], add(slots, listeners[1]));

const at = (slots: TList<TSlot>, cursor: TNat): TSlotResult =>
    slots[0] === "nil"
        ? ["end"]
        : cursor[0] === "zero"
            ? ["found", slots[1]]
            : at(slots[2], cursor[1]);

const select = (
    rules: TList<TRule>,
    used: TList<TCode>,
    listener: TListener,
    event: TEvent,
): TRuleResult => {
    if (rules[0] === "nil") return ["none"];
    const rule: TRule = rules[1];
    return rule[1] === listener && rule[2] === event &&
        !contains(used, rule[0])
        ? ["found", rule]
        : select(rules[2], used, listener, event);
};

const begin = (scenario: TScenario): TState => [
    seed(scenario[0], ["nil"]),
    ["cons", ["dispatch", scenario[2], ["zero"]], ["nil"]],
    ["nil"],
    ["cons", ["enter", scenario[2]], ["nil"]],
];

const visit = (
    scenario: TScenario,
    state: TState,
    event: TEvent,
    listener: TListener,
): TState => {
    const selected: TRuleResult = select(
        scenario[1], state[2], listener, event,
    );
    const trace: TList<TTrace> = append(
        state[3], ["visit", event, listener],
    );
    return selected[0] === "none"
        ? [state[0], state[1], state[2], trace]
        : [
            state[0],
            [
                "cons",
                ["callback", event, listener, selected[1][0], selected[1][3]],
                state[1],
            ],
            ["cons", selected[1][0], state[2]],
            trace,
        ];
};

const action = (state: TState, instruction: TAction): TState => {
    if (instruction[0] === "add") return [
        add(state[0], instruction[1]),
        state[1], state[2], append(state[3], instruction),
    ];
    if (instruction[0] === "delete") return [
        remove(state[0], instruction[1]),
        state[1], state[2], append(state[3], instruction),
    ];
    return [
        state[0],
        ["cons", ["dispatch", instruction[1], ["zero"]], state[1]],
        state[2],
        append(state[3], ["enter", instruction[1]]),
    ];
};

const resumeCallback = (
    state: TState,
    frame: TCallbackFrame,
    tail: TList<TFrame>,
): TState => frame[4][0] === "nil"
    ? [state[0], tail, state[2], state[3]]
    : action([
        state[0],
        [
            "cons",
            ["callback", frame[1], frame[2], frame[3], frame[4][2]],
            tail,
        ],
        state[2], state[3],
    ], frame[4][1]);

const resumeDispatch = (
    scenario: TScenario,
    state: TState,
    frame: TDispatchFrame,
    tail: TList<TFrame>,
): TState => {
    const found: TSlotResult = at(state[0], frame[2]);
    if (found[0] === "end") return [
        state[0], tail, state[2], append(state[3], ["leave", frame[1]]),
    ];
    const advanced: TState = [
        state[0],
        ["cons", ["dispatch", frame[1], ["succ", frame[2]]], tail],
        state[2], state[3],
    ];
    return found[1][1]
        ? visit(scenario, advanced, frame[1], found[1][0])
        : advanced;
};

const step = (scenario: TScenario, state: TState): TTransition => {
    if (state[1][0] === "nil") return ["done", state];
    const frame: TFrame = state[1][1];
    return [
        "step",
        frame[0] === "dispatch"
            ? resumeDispatch(scenario, state, frame, state[1][2])
            : resumeCallback(state, frame, state[1][2]),
    ];
};

export { begin, step };
