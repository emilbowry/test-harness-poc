import type { TProgress, TBinary, TBuild } from "./probe.types.ts";

const speed: TBinary = (...args) => args[1] <= 0 ? 0 : args[0] / args[1];
const remaining: TBinary = (...args) => {
    const difference: number = args[1] - args[0];
    return difference <= 0 ? 0 : difference;
};
const progress: TBuild = (...args) => {
    const result: TProgress = [
        args[0] / args[1],
        speed(args[0], args[2]),
        remaining(args[0], args[1]),
    ];
    return result;
};

export { speed, remaining, progress };
