import { ThemeContext } from "./theme-context";
import type { IChildrenComponent } from "./react.interfaces";

const ThemeProvider: IChildrenComponent = (...props) => (
    <ThemeContext value="dark">{props[0].children}</ThemeContext>
);

export { ThemeProvider };
