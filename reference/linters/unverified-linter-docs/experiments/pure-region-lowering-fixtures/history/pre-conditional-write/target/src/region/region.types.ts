type TData5 = false;
type TData6 = true;
type TData4 = TData5 | TData6;
type TData3 = [TData4];
type TCode0 = (...args: TData3) => number;
type TDataS1 = 1;
type TDataS2 = 2;
type TDataS3 = TDataS1 | TDataS2;

export type {
    TCode0,
    TData3,
    TData4,
    TData5,
    TData6,
    TDataS1,
    TDataS2,
    TDataS3,
};
