import type { IChildrenComponent } from "../react/react.interfaces";
import { STATUS_DOT_CLOSED, STATUS_DOT_OPEN } from "./status-dot.styles";

const StatusDotOpen: IChildrenComponent = (...props) => (
    <span style={STATUS_DOT_OPEN}>{props[0].children}</span>
);

const StatusDotClosed: IChildrenComponent = (...props) => (
    <span style={STATUS_DOT_CLOSED}>{props[0].children}</span>
);

export { StatusDotClosed, StatusDotOpen };
