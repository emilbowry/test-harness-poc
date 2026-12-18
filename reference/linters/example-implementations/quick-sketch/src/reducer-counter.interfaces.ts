import type { Dispatch } from "react";
// All external API's must be wrapped at the boundary with an interface 
// to enforce purity
interface ICountDispatch extends Dispatch<1 | -1> {}

export type { ICountDispatch };
