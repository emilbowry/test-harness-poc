import type { IChildrenComponent } from "../react/react.interfaces.js";
import {
    STATUS_DOT_AVAILABLE,
    STATUS_DOT_UNAVAILABLE,
} from "./status-dot.styles.js";

const StatusDotAvailable: IChildrenComponent = (...props) => (
    <span style={STATUS_DOT_AVAILABLE}>{props[0].children}</span>
);

const StatusDotUnavailable: IChildrenComponent = (...props) => (
    <span style={STATUS_DOT_UNAVAILABLE}>{props[0].children}</span>
);

export { StatusDotAvailable, StatusDotUnavailable };
