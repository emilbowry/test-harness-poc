export const nativeDispatch = scenario => {
    const trace = [];
    const used = new Set();
    const listeners = new Set();
    const ids = new Map();
    const callbacks = new Map();
    let operations = 0;
    const record = event => {
        operations += 1;
        if (operations > 10000) throw new Error("Native oracle budget exhausted");
        trace.push(event);
    };
    const dispatch = event => {
        record(["enter", event]);
        for (const callback of listeners) callback(event);
        record(["leave", event]);
    };
    for (const id of ["A", "B", "C"]) {
        const callback = event => {
            record(["visit", event, id]);
            const rule = scenario.rules.find(candidate =>
                candidate.listener === id && candidate.event === event &&
                !used.has(candidate.id));
            if (rule === undefined) return;
            used.add(rule.id);
            for (const action of rule.actions) {
                if (action[0] === "add") {
                    record(action);
                    listeners.add(callbacks.get(action[1]));
                } else if (action[0] === "delete") {
                    record(action);
                    listeners.delete(callbacks.get(action[1]));
                } else if (action[0] === "dispatch") {
                    dispatch(action[1]);
                } else {
                    throw new Error("Unsupported oracle instruction");
                }
            }
        };
        callbacks.set(id, callback);
        ids.set(callback, id);
    }
    for (const id of scenario.initial) listeners.add(callbacks.get(id));
    dispatch(scenario.event);
    return {
        trace,
        listeners: [...listeners].map(callback => ids.get(callback)),
        used: [...used].sort(),
    };
};
