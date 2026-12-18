import { READ, WRITE_INPUT, DONE, ONE } from "./probe.consts.ts";
import type {
    TOperation,
    TBit,
    TResume,
    TRequestCase,
    TRequest,
} from "./probe.types.ts";

const afterEither: TResume<TOperation, TBit> = (...input) => [
    DONE,
    input[0] ?? ONE,
];

const unsealed: TRequestCase<TOperation, TBit> = [
    READ,
    WRITE_INPUT,
    afterEither,
];

const rejected: TRequest<TBit> = unsealed;

export { rejected };
