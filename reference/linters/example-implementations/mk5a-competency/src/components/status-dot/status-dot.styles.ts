import type { IStyle } from "../style/style.interfaces";
import {
    CLOSED_OPACITY,
    VAR_STATUS_CLOSED,
    STATUS_DOT_SIZE,
    VAR_STATUS_OPEN,
} from "../tokens/tokens.consts";
import { FULL_OPACITY } from "./status-dot.consts";

const STATUS_DOT_OPEN: IStyle<string> = {
    display: "inline-block",
    width: STATUS_DOT_SIZE,
    height: STATUS_DOT_SIZE,
    borderRadius: `calc(${STATUS_DOT_SIZE} / 2)`,
    backgroundColor: VAR_STATUS_OPEN,
    opacity: FULL_OPACITY,
};

const STATUS_DOT_CLOSED: IStyle<string> = {
    ...STATUS_DOT_OPEN,
    backgroundColor: VAR_STATUS_CLOSED,
    opacity: CLOSED_OPACITY,
};

export { STATUS_DOT_CLOSED, STATUS_DOT_OPEN };
