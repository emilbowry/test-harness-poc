import type {
    TBranch0,
    TCode0,
    TData4,
} from "./region.types.ts";

const branch0: TBranch0 = (...args) => {
    const v2: TData4 = args[0] === "args[0]";
    return v2;
};

const code0: TCode0 = (...args0) => {
    const v0: string = args0[0];
    const v1: TData4 = args0[1];
    return v1 ? branch0(v0) : false;
};

export { code0 };
