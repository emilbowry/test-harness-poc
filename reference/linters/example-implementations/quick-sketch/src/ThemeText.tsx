import { useContext } from "react";

import type { IChildrenComponent } from "./react.interfaces";
import { ThemeContext } from "./theme-context";

const ThemeText: IChildrenComponent = (...props) => (
    <span>
        {props[0].children}
        {useContext(ThemeContext)}
    </span>
);

export { ThemeText };
