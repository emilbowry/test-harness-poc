import type { ILabel } from "./label.interfaces";
import { labelStyle } from "./label.styles";

const Label: ILabel = (...props) => (
    <span style={labelStyle("24px")}>{props[0].children}</span>
);

export { Label };
