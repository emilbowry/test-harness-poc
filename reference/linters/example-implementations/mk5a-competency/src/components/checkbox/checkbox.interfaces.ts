import type { Dispatch, SetStateAction } from "react";

interface ISetChecked<S extends boolean> extends Dispatch<SetStateAction<S>> {}

export type { ISetChecked };
