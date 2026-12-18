// 2.1.2.1 — max-total-depth
// Rule: local/max-total-depth (default max: 3)

// === FAIL: too deep (tooDeep) ===

type TDeepArgs = [number];
type TDeepReturn = number;
const failDeep: (
    ...args: TDeepArgs
) => TDeepReturn = (...args) => {
    if (args[0] > 0) {
        if (args[0] > 1) {
            if (args[0] > 2) {
                return args[0];
            }
            return 2;
        }
        return 1;
    }
    return 0;
};

// === PASS: shallow (within 3 levels) ===

type TShallowArgs = [number];
type TShallowReturn = number;
const passShallow: (
    ...args: TShallowArgs
) => TShallowReturn = (...args) => {
    if (args[0] > 0) {
        return args[0];
    }
    return 0;
};

export { failDeep, passShallow };
export type {
    TDeepArgs,
    TDeepReturn,
    TShallowArgs,
    TShallowReturn,
};
