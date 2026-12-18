import type {
    IContext,
    ITab,
} from "../../components/tab-bar/tab-bar.interfaces";
import type { TData } from "../data/data.types";
import type { ISetTasks } from "./session.interfaces";

type TTask = TData["allVmis"][number];

type TTasks = Array<TTask>;

type TEntry = [TTask, TTask, TTask, TTask, TTask];

type TEntries = Array<TEntry>;

type TSeedPadWear = [
    "Pad wear inspection",
    "Brakes",
    "VMI-204 pad wear",
    "E2M-5488",
    "2026-05-14",
];

type TSeedActuation = [
    "Actuation service check",
    "Brakes",
    "Brake actuation check",
    "E2M-5490",
    "2026-06-11",
];

type TSeedBogieTorque = [
    "Bogie torque audit",
    "Bogie frame",
    "Bogie frame torque check",
    "E2M-5521",
    "2026-07-01",
];

type TSeedEntries = [TSeedPadWear, TSeedActuation, TSeedBogieTorque];

type TTaskCell = [TEntries, ISetTasks<TEntries>];

type TTasksContext = IContext<TTaskCell>;

type TListCell<G extends TTasks> = [G, number];

type TToRow = <G extends TTasks>(...cell: TListCell<G>) => ITab<G>;

export type {
    TEntries,
    TEntry,
    TListCell,
    TSeedActuation,
    TSeedBogieTorque,
    TSeedEntries,
    TSeedPadWear,
    TTask,
    TTaskCell,
    TTasks,
    TTasksContext,
    TToRow,
};
