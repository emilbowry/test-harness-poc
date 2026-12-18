import { Z_OVERLAY } from "../overlay/overlay.consts";
import type { IStyle } from "../style/style.interfaces";
import {
    BODY2_SIZE_PX,
    FONT_STACK,
    HAIRLINE_PX,
    SPACING_LG,
    SPACING_MD,
    SPACING_XL,
    VAR_BG,
    VAR_BORDER,
    VAR_SCRIM,
    VAR_TEXT_PRIMARY,
    ZERO_PX,
} from "../tokens/tokens.consts";
import { Z_LIFT } from "./walkthrough.consts";
import type { TLiftOf } from "./walkthrough.types";

const SCRIM_FULL: IStyle<string> = {
    position: "fixed",
    top: ZERO_PX,
    left: ZERO_PX,
    right: ZERO_PX,
    bottom: ZERO_PX,
    zIndex: Z_OVERLAY,
    backgroundColor: VAR_SCRIM,
    borderStyle: "none",
    padding: ZERO_PX,
    cursor: "pointer",
};

const DOCK: IStyle<string> = {
    position: "fixed",
    left: ZERO_PX,
    right: ZERO_PX,
    bottom: ZERO_PX,
    zIndex: Z_LIFT,
    boxSizing: "border-box",
    display: "flex",
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING_MD,
    paddingTop: SPACING_MD,
    paddingBottom: SPACING_MD,
    paddingLeft: SPACING_LG,
    paddingRight: SPACING_LG,
    backgroundColor: VAR_BG,
    borderTopStyle: "solid",
    borderTopWidth: HAIRLINE_PX,
    borderTopColor: VAR_BORDER,
    fontFamily: FONT_STACK,
};

const DOCK_TIP: IStyle<string> = {
    flexGrow: 1,
    fontSize: BODY2_SIZE_PX,
    color: VAR_TEXT_PRIMARY,
};

const TRACK_SPAN: IStyle<string> = {
    display: "flex",
    flexShrink: 0,
    width: `calc(${SPACING_XL} * 8)`,
};

const liftOf: TLiftOf = (...cell) =>
    `.${cell[0]}{position:relative;z-index:101;background:rgb(var(--bg))}`;

export { DOCK, DOCK_TIP, liftOf, SCRIM_FULL, TRACK_SPAN };
