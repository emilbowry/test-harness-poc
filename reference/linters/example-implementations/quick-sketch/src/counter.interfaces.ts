import type {
    Dispatch,
    SetStateAction,
} from "react";
// All external API's must be wrapped at the boundary with an interface 
// to enforce purity
interface ISetCount<S extends number> extends Dispatch<SetStateAction<S>> {}

export type { ISetCount };
