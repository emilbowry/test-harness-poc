import type { IChildrenComponent } from "../react/react.interfaces.js";
import { SURFACE } from "./surface.styles.js";

const Surface: IChildrenComponent = (...props) => (
    <section style={SURFACE}>{props[0].children}</section>
);

export { Surface };
