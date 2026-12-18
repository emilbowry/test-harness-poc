import type { TEntries, TSeedEntries, TTasks } from "./session.types";

const NONE_TASKS: TTasks = [];

const NONE_ENTRIES: TEntries = [];

const SEED_ENTRIES: TSeedEntries = [
    [
        "Pad wear inspection",
        "Brakes",
        "VMI-204 pad wear",
        "E2M-5488",
        "2026-05-14",
    ],
    [
        "Actuation service check",
        "Brakes",
        "Brake actuation check",
        "E2M-5490",
        "2026-06-11",
    ],
    [
        "Bogie torque audit",
        "Bogie frame",
        "Bogie frame torque check",
        "E2M-5521",
        "2026-07-01",
    ],
];

export { NONE_ENTRIES, NONE_TASKS, SEED_ENTRIES };
