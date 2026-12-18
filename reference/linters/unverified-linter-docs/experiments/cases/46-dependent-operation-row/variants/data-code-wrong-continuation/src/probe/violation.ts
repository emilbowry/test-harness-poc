import { READ, WRITE, READ_INPUT, WRITE_INPUT, UNIT, ONE } from "./probe.consts.ts";
import type {
    TAfterRead, TAfterWrite, TDataResume, TDataRequest, TRead, TWrite,
} from "./probe.types.ts";

const AFTER_READ: TAfterRead = "after-read";

const AFTER_WRITE: TAfterWrite = "after-write";

const readResume: TDataResume<TRead> = [AFTER_READ, UNIT];

const writeResume: TDataResume<TWrite> = [AFTER_WRITE, ONE];

const readRequest: TDataRequest = [READ, READ_INPUT, writeResume];

const writeRequest: TDataRequest = [WRITE, WRITE_INPUT, writeResume];

export { readRequest, writeRequest };
