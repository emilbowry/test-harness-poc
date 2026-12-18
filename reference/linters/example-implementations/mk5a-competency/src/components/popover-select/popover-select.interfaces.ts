import type { Dispatch, SetStateAction } from "react";

interface ISetFlags<S extends Array<boolean>>
    extends Dispatch<SetStateAction<S>> {}

export type { ISetFlags };
