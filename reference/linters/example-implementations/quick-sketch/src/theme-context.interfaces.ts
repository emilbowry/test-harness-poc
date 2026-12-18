import type { Context } from "react";
// All external API's must be wrapped at the boundary with an interface 
// to enforce purity
interface IThemeContext extends Context<string> {}

export type { IThemeContext };
