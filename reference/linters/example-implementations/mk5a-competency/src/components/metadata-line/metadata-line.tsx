import type { IChildrenComponent } from "../react/react.interfaces";
import { SEPARATOR } from "./metadata-line.consts";
import { lineStyle } from "./metadata-line.styles";
import type { TIsPresent, TItems, TToFragment } from "./metadata-line.types";

const items: TItems = ["Updated 2 hours ago", "3 photos", "", "v4"];

const isPresent: TIsPresent = (...cell) => cell[0].length > 0;

const toFragment: TToFragment = (...cell) => (
    <span key={cell[1]}>
        {cell[1] > 0 ? SEPARATOR : ""}
        {cell[0]}
    </span>
);

const MetadataLine: IChildrenComponent = (...props) => (
    <span style={lineStyle}>
        {items.filter(isPresent).map(toFragment)}
        {props[0].children}
    </span>
);

export { MetadataLine };
