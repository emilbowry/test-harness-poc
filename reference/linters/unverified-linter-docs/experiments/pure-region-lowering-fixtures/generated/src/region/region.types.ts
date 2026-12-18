type TBranch0Args = [number, number];
type TBranch0 = (...args: TBranch0Args) => number;
type TBranch1Args = [number];
type TBranch1 = (...args: TBranch1Args) => number;
type TData15 = false;
type TData16 = true;
type TData14 = TData15 | TData16;
type TData9 = [number, number, number, number, number, number, number, number];
type TData13 = null;
type TData12 = TData13 | string;
type TData10 = [string, TData12, number, TData14];
type TData8 = [TData9, TData10, number];
type TCode0 = (...args: TData8) => number;
type TData20 = TData13 | number;
type TData19 = [
    number,
    string,
    number,
    number,
    number,
    number,
    TData12,
    number,
    TData20,
    number,
];
type TCode1 = (...args: TData8) => TData19;
type TData25 = [TData10, number, number];
type TCode2 = (...args: TData25) => TData14;
type TDataS2 = TData14 | TData16;

export type {
    TBranch0,
    TBranch0Args,
    TBranch1,
    TBranch1Args,
    TCode0,
    TCode1,
    TCode2,
    TData10,
    TData12,
    TData13,
    TData14,
    TData15,
    TData16,
    TData19,
    TData20,
    TData25,
    TData8,
    TData9,
    TDataS2,
};
