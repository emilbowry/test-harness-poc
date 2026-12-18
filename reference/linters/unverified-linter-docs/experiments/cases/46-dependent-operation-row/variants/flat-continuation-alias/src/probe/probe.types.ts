type TRead = "read";

type TWrite = "write";

type TOperation = TRead | TWrite;

type TPath = "config";

type TBit = 0 | 1;

type TUnit = undefined;

type TDone = "done";

type TReadInput = [TPath];

type TWriteInput = [TPath, TBit];

type TReadRow = [TReadInput, TBit];

type TWriteRow = [TWriteInput, TUnit];

type TOperationRow<K extends TOperation> = K extends TRead
    ? TReadRow
    : K extends TWrite ? TWriteRow : never;

type TSignature = { [K in TOperation]: TOperationRow<K> };

type TReplyInput<K extends TOperation> = [TSignature[K][1]];

type TResume<K extends TOperation, A extends TBit> = (
    ...input: TReplyInput<K>
) => TProgram<A>;

type TRequestCase<K extends TOperation, A extends TBit> = [
    K,
    TSignature[K][0],
    TResume<K, A>,
];

type TRequestCases<A extends TBit> = {
    [K in TOperation]: TRequestCase<K, A>
};

type TRequest<A extends TBit> = TRequestCases<A>[TOperation];

type TReplyCase<K extends TOperation> = [K, TSignature[K][1]];

type TReplyCases = { [K in TOperation]: TReplyCase<K> };

type TReply = TReplyCases[TOperation];

type TCompleted<A extends TBit> = [TDone, A];

type TProgram<A extends TBit> = TCompleted<A> | TRequest<A>;

export type {
    TRead,
    TWrite,
    TOperation,
    TPath,
    TBit,
    TUnit,
    TDone,
    TReadInput,
    TWriteInput,
    TOperationRow,
    TSignature,
    TReplyInput,
    TResume,
    TRequestCase,
    TRequest,
    TReply,
    TProgram,
};
type TFlatResume<K extends TOperation> = (
    ...input: TReplyInput<K>
) => TBit;

export type { TFlatResume };
