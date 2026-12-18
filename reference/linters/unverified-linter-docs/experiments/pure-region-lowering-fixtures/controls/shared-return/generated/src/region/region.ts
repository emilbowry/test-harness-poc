import type {
    TCode0,
    TData4,
    TData5,
} from "./region.types.ts";

const code0: TCode0 = (...args0) => {
    const v0: number = args0[0];
    const v1: number = v0 + 1;
    const v2: TData4 = [v1];
    const v3: TData5 = [v2, v2];
    return v3;
};

export { code0 };
