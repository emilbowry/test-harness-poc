import type {
    TRead,
    TWrite,
    TPath,
    TBit,
    TUnit,
    TDone,
    TReadInput,
    TWriteInput,
} from "./probe.types.ts";

const READ: TRead = "read";

const WRITE: TWrite = "write";

const PATH: TPath = "config";

const ONE: TBit = 1;

const UNIT: TUnit = undefined;

const DONE: TDone = "done";

const READ_INPUT: TReadInput = [PATH];

const WRITE_INPUT: TWriteInput = [PATH, ONE];

export { READ, WRITE, ONE, UNIT, DONE, READ_INPUT, WRITE_INPUT };
