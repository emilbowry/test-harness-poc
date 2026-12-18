import type { IStyle } from "../style/style.interfaces.js";
import {
    COLOR_ACCENT,
    COLOR_UNAVAILABLE,
} from "../tokens/tokens.consts.js";

const STATUS_DOT_AVAILABLE: IStyle = {
    display: "inline-block",
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: COLOR_ACCENT,
};

const STATUS_DOT_UNAVAILABLE: IStyle = {
    ...STATUS_DOT_AVAILABLE,
    backgroundColor: COLOR_UNAVAILABLE,
};

export { STATUS_DOT_AVAILABLE, STATUS_DOT_UNAVAILABLE };
