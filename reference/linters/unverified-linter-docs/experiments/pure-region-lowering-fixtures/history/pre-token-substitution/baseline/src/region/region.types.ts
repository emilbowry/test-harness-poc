type TBranch0Args = [string];
type TData2 = false;
type TData5 = true;
type TData4 = TData2 | TData5;
type TBranch0 = (...args: TBranch0Args) => TData4;
type TData6 = [string, TData4];
type TCode0 = (...args: TData6) => TData4;

export type {
    TBranch0,
    TBranch0Args,
    TCode0,
    TData2,
    TData4,
    TData5,
    TData6,
};
