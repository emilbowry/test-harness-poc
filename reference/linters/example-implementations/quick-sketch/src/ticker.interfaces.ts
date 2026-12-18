import type {
    Dispatch,
    SetStateAction,
} from "react";
// All external API's must be wrapped at the boundary with an interface 
// to enforce purity
interface ISetCount extends Dispatch<SetStateAction<number>> {}

export type { ISetCount };
