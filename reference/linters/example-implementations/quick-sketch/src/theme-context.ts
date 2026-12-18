import { createContext } from "react";

import type { IThemeContext } from "./theme-context.interfaces";

const ThemeContext: IThemeContext = createContext("light");

export { ThemeContext };
