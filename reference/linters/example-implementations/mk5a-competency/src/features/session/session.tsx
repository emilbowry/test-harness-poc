import { createContext, useState } from "react";

import type {
    IChildrenComponent,
} from "../../components/react/react.interfaces";
import { NONE_ENTRIES, SEED_ENTRIES } from "./session.consts";
import type { ISetTasks } from "./session.interfaces";
import type { TEntries, TTaskCell, TTasksContext } from "./session.types";

const NOOP: ISetTasks<TEntries> = (...rest) => rest[0];

const TasksContext: TTasksContext = createContext<TTaskCell>([
    NONE_ENTRIES,
    NOOP,
]);

const WithSession: IChildrenComponent = (...props) => {
    const cell: TTaskCell = useState<TEntries>(SEED_ENTRIES);
    return <TasksContext value={cell}>{props[0].children}</TasksContext>;
};

export { TasksContext, WithSession };
