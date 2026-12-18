import type { Dispatch, SetStateAction } from "react";

interface ISetTasks<S extends Array<Array<string>>>
    extends Dispatch<SetStateAction<S>> {}

export type { ISetTasks };
