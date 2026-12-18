import type { IStyle } from "../style/style.interfaces.js";
import {
    COLOR_BORDER,
    COLOR_SURFACE,
    COLOR_TEXT,
    FONT_STACK,
} from "../tokens/tokens.consts.js";
import { FULL_WIDTH } from "./text-input.consts.js";

const TEXT_INPUT: IStyle = {
    boxSizing: "border-box",
    width: FULL_WIDTH,
    minHeight: 42,
    paddingTop: 10,
    paddingRight: 12,
    paddingBottom: 10,
    paddingLeft: 12,
    borderStyle: "solid",
    borderWidth: 1,
    borderColor: COLOR_BORDER,
    borderRadius: 8,
    backgroundColor: COLOR_SURFACE,
    color: COLOR_TEXT,
    fontFamily: FONT_STACK,
    fontSize: 15,
};

export { TEXT_INPUT };
