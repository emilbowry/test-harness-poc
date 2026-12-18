import type {
    TBranch0,
    TBranch1,
    TCode0,
    TCode1,
    TCode2,
    TData10,
    TData12,
    TData14,
    TData19,
    TData20,
    TData9,
    TDataS2,
} from "./region.types.ts";

const branch0: TBranch0 = (...args) => {
    const v10: number = args[0] * 1000;
    const v11: number = v10 / args[1];
    return v11;
};

const branch1: TBranch1 = (...args) => {
    const v34: TData14 = args[0] <= 0;
    return v34 ? 0 : args[0];
};

const code0: TCode0 = (...args0) => {
    const v0: TData9 = args0[0];
    const v1: number = v0[3];
    const v2: TData10 = args0[1];
    const v3: number = v2[2];
    const v4: number = v1 + v3;
    const v5: number = args0[2];
    const v6: TData9 = args0[0];
    const v7: number = v6[5];
    const v8: number = v5 - v7;
    const v9: TData14 = v8 > 0;
    return v9 ? branch0(v4, v8) : 0;
};

const code1: TCode1 = (...args1) => {
    const v12: TData9 = args1[0];
    const v13: number = v12[0];
    const v14: TData10 = args1[1];
    const v15: string = v14[0];
    const v16: TData9 = args1[0];
    const v17: number = v16[1];
    const v18: TData9 = args1[0];
    const v19: number = v18[2];
    const v20: TData9 = args1[0];
    const v21: number = v20[3];
    const v22: TData10 = args1[1];
    const v23: number = v22[2];
    const v24: number = v21 + v23;
    const v25: TData9 = args1[0];
    const v26: number = v25[4];
    const v27: TData10 = args1[1];
    const v28: TData12 = v27[1];
    const v29: number = args1[2];
    const v30: TData9 = args1[0];
    const v31: number = v30[7];
    const v32: number = v29 - v31;
    const v33: number = v32 / 1000;
    const v35: number = branch1(v33);
    const v36: TData9 = args1[0];
    const v37: TData10 = args1[1];
    const v38: number = args1[2];
    const v39: number = code0(v36, v37, v38);
    const v40: number = v26 - v24;
    const v41: number = v40 / v39;
    const v42: TData14 = v39 > 0;
    const v43: TData20 = v42 ? v41 : null;
    const v44: TData19 = [v13, v15, v17, v19, v24, v26, v28, v39, v43, v35];
    return v44;
};

const code2: TCode2 = (...args2) => {
    const v45: number = args2[2];
    const v46: number = args2[1];
    const v47: number = v45 - v46;
    const v48: TData14 = v47 >= 250;
    const v49: TData10 = args2[0];
    const v50: TData14 = v49[3];
    const v51: TDataS2 = v50 ? true : v48;
    return v51;
};

export { code0, code1, code2 };
