import type { IStyle } from "../style/style.interfaces";
import { ROUND_PERCENT } from "../spinner/spinner.consts";
import { RING_SM_PX } from "../spinner/spinner.consts";
import { FULL_WIDTH } from "../text-input/text-input.consts";
import {
    BODY2_SIZE_PX,
    CAPTION_SIZE_PX,
    FONT_STACK,
    HAIRLINE_PX,
    RADIUS_CONTROL_PX,
    SPACING_SM,
    SPACING_XS,
    VAR_ACCENT,
    VAR_ACCENT_GHOST,
    VAR_BG,
    VAR_BORDER,
    VAR_ON_ACCENT,
    VAR_TEXT_PRIMARY,
    VAR_TEXT_PRIMARY_FADED,
    WEIGHT_REGULAR,
    WEIGHT_SEMIBOLD,
    ZERO_PX,
} from "../tokens/tokens.consts";
import {
    DISC_SIZE,
    FUTURE_OPACITY,
    LINK_END,
    LINK_START,
    LINK_TOP,
} from "./wizard.consts";

const TRACK_ROW: IStyle<string> = {
    flexGrow: 1,
    display: "flex",
    flexDirection: "row",
};

const COLUMN: IStyle<string> = {
    position: "relative",
    flexGrow: 1,
    flexBasis: ZERO_PX,
    minWidth: ZERO_PX,
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: SPACING_XS,
};

const LINK_OFF: IStyle<string> = {
    position: "absolute",
    top: LINK_TOP,
    left: LINK_START,
    right: LINK_END,
    height: RING_SM_PX,
    backgroundColor: VAR_BORDER,
};

const LINK_ON: IStyle<string> = {
    ...LINK_OFF,
    backgroundColor: VAR_ACCENT,
};

const DISC_NEXT: IStyle<string> = {
    position: "relative",
    boxSizing: "border-box",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
    width: DISC_SIZE,
    height: DISC_SIZE,
    borderRadius: ROUND_PERCENT,
    borderStyle: "none",
    padding: ZERO_PX,
    cursor: "default",
    backgroundColor: VAR_BORDER,
    color: VAR_TEXT_PRIMARY_FADED,
    fontSize: CAPTION_SIZE_PX,
    fontFamily: FONT_STACK,
    fontWeight: WEIGHT_SEMIBOLD,
};

const DISC_HERE: IStyle<string> = {
    ...DISC_NEXT,
    backgroundColor: VAR_ACCENT_GHOST,
    color: VAR_ON_ACCENT,
};

const DISC_DONE: IStyle<string> = {
    ...DISC_NEXT,
    cursor: "pointer",
    backgroundColor: VAR_ACCENT,
    color: VAR_ON_ACCENT,
};

const LABEL_OFF: IStyle<string> = {
    maxWidth: FULL_WIDTH,
    textAlign: "center",
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis",
    color: VAR_TEXT_PRIMARY,
    opacity: FUTURE_OPACITY,
    fontSize: CAPTION_SIZE_PX,
    fontFamily: FONT_STACK,
    fontWeight: WEIGHT_REGULAR,
};

const LABEL_ON: IStyle<string> = {
    ...LABEL_OFF,
    opacity: 1,
    fontWeight: WEIGHT_SEMIBOLD,
};

const STEP_LIST: IStyle<string> = {
    display: "flex",
    flexDirection: "column",
    gap: SPACING_XS,
};

const STEP_ROW: IStyle<string> = {
    boxSizing: "border-box",
    display: "flex",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    textAlign: "left",
    padding: SPACING_SM,
    backgroundColor: VAR_BG,
    borderStyle: "solid",
    borderWidth: HAIRLINE_PX,
    borderColor: VAR_BORDER,
    borderRadius: RADIUS_CONTROL_PX,
    cursor: "pointer",
    color: VAR_TEXT_PRIMARY,
    fontSize: BODY2_SIZE_PX,
    fontFamily: FONT_STACK,
};

export {
    COLUMN,
    DISC_DONE,
    DISC_HERE,
    DISC_NEXT,
    LABEL_OFF,
    LABEL_ON,
    LINK_OFF,
    LINK_ON,
    STEP_LIST,
    STEP_ROW,
    TRACK_ROW,
};
