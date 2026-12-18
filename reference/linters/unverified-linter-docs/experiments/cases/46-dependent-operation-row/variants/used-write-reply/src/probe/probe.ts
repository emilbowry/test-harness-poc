import {
    READ,
    WRITE,
    ONE,
    UNIT,
    DONE,
    READ_INPUT,
    WRITE_INPUT,
} from "./probe.consts.ts";
import type {
    TRead,
    TWrite,
    TBit,
    TResume,
    TRequest,
    TReply,
} from "./probe.types.ts";

const afterRead: TResume<TRead, TBit> = (...input) => [DONE, input[0]];

const afterWrite: TResume<TWrite, TBit> = (...input) => [DONE, input[0][1]];

const readRequest: TRequest<TBit> = [READ, READ_INPUT, afterRead];

const writeRequest: TRequest<TBit> = [WRITE, WRITE_INPUT, afterWrite];

const readReply: TReply = [READ, ONE];

const writeReply: TReply = [WRITE, [WRITE, ONE]];

export {
    afterRead,
    afterWrite,
    readRequest,
    writeRequest,
    readReply,
    writeReply,
};
