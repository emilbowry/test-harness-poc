import type {
    Dispatch,
    SetStateAction,
} from "react";
// All external API's must be wrapped at the boundary with an interface 
// to enforce purity
interface ISetName extends Dispatch<SetStateAction<string>> {}

export type { ISetName };
