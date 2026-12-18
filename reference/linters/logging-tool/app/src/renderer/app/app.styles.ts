import type { IStyle } from "../../ui-library/style/style.interfaces.js";
import {
    COLOR_ACCENT,
    COLOR_BORDER,
    COLOR_SURFACE,
    COLOR_TEXT,
    COLOR_UNAVAILABLE,
    FONT_STACK,
} from "../../ui-library/tokens/tokens.consts.js";
import {
    AUTO_MARGIN,
    MAX_WIDTH,
    MIN_HEIGHT,
    RESPONSIVE_PADDING,
} from "./app.consts.js";
import type { TDeviceRowStyles } from "./app.types.js";
import { FULL_WIDTH } from "../../ui-library/text-input/text-input.consts.js";

const SHELL: IStyle = {
    boxSizing: "border-box",
    width: FULL_WIDTH,
    minHeight: MIN_HEIGHT,
    padding: RESPONSIVE_PADDING,
    color: COLOR_TEXT,
    backgroundColor: COLOR_SURFACE,
    fontFamily: FONT_STACK,
};

const CONTENT: IStyle = {
    boxSizing: "border-box",
    width: FULL_WIDTH,
    maxWidth: MAX_WIDTH,
    margin: AUTO_MARGIN,
};

const DEVICE_LIST: IStyle = {
    display: "grid",
    gap: 12,
    marginTop: 18,
};

const DEVICE_ROW: IStyle = {
    display: "grid",
    gap: 14,
    padding: 16,
    borderStyle: "solid",
    borderWidth: 1,
    borderColor: COLOR_BORDER,
    borderRadius: 10,
};

const DEVICE_ROW_MAIN: IStyle = {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 16,
};

const DEVICE_ROW_UNAVAILABLE: IStyle = {
    ...DEVICE_ROW,
    color: COLOR_UNAVAILABLE,
    backgroundColor: COLOR_SURFACE,
};

const DEVICE_ROWS: TDeviceRowStyles = [
    DEVICE_ROW_UNAVAILABLE,
    DEVICE_ROW,
];

const DEVICE_TITLE: IStyle = {
    marginTop: 0,
    marginBottom: 6,
    fontSize: 17,
};

const DEVICE_STATUS: IStyle = {
    display: "flex",
    alignItems: "center",
    gap: 8,
    margin: 0,
    fontSize: 13,
};

const STATUS_PANEL: IStyle = {
    marginTop: 18,
};

const PROGRESS_PANEL: IStyle = {
    display: "grid",
    gap: 7,
};

const PROGRESS_BAR: IStyle = {
    width: FULL_WIDTH,
};

const PROGRESS_TEXT: IStyle = {
    margin: 0,
    fontSize: 13,
};

const LOGIN_SHELL: IStyle = {
    ...SHELL,
    display: "grid",
    alignItems: "center",
};

const LOGIN_CONTENT: IStyle = {
    ...CONTENT,
    maxWidth: 480,
};

const LOGIN_PANEL: IStyle = {
    display: "grid",
    gap: 18,
};

const LOGIN_FORM: IStyle = {
    display: "grid",
    gap: 16,
};

const LOGIN_FIELD: IStyle = {
    display: "grid",
    gap: 7,
};

const LOGIN_LABEL: IStyle = {
    fontSize: 13,
    fontWeight: 600,
};

const LOGIN_HINT: IStyle = {
    margin: 0,
    fontSize: 13,
    lineHeight: 1.5,
};

const LOGIN_ERROR: IStyle = {
    margin: 0,
    color: COLOR_ACCENT,
    fontWeight: 600,
};

const PATH: IStyle = {
    overflowWrap: "anywhere",
    fontFamily: "monospace",
};

export {
    CONTENT,
    DEVICE_LIST,
    DEVICE_ROW,
    DEVICE_ROW_UNAVAILABLE,
    DEVICE_ROW_MAIN,
    DEVICE_ROWS,
    DEVICE_STATUS,
    DEVICE_TITLE,
    LOGIN_ERROR,
    LOGIN_CONTENT,
    LOGIN_FIELD,
    LOGIN_FORM,
    LOGIN_HINT,
    LOGIN_LABEL,
    LOGIN_PANEL,
    LOGIN_SHELL,
    PATH,
    PROGRESS_BAR,
    PROGRESS_PANEL,
    PROGRESS_TEXT,
    SHELL,
    STATUS_PANEL,
};
