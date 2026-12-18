import type { IStyle } from "../style/style.interfaces";
import { FULL_WIDTH } from "../text-input/text-input.consts";
import { RING_SM_PX } from "../spinner/spinner.consts";
import {
    BODY2_SIZE_PX,
    CAPTION_SIZE_PX,
    FONT_STACK,
    HAIRLINE_PX,
    RADIUS_CONTROL_PX,
    SPACING_SM,
    SPACING_XL,
    SPACING_XS,
    VAR_ACCENT,
    VAR_BG,
    VAR_BORDER,
    VAR_TEXT_PRIMARY,
    VAR_TEXT_SECONDARY,
    WEIGHT_SEMIBOLD,
    ZERO_PX,
} from "../tokens/tokens.consts";

const BOARD: IStyle<string> = {
    display: "flex",
    flexDirection: "row",
    alignItems: "stretch",
    gap: SPACING_SM,
    width: FULL_WIDTH,
    fontFamily: FONT_STACK,
};

const COLUMN_BOX: IStyle<string> = {
    display: "flex",
    flexDirection: "column",
    gap: SPACING_SM,
    boxSizing: "border-box",
    flexGrow: 1,
    flexBasis: `calc(${SPACING_XL} * 6)`,
    backgroundColor: "transparent",
};

const COLUMN_TITLE: IStyle<string> = {
    margin: ZERO_PX,
    paddingBottom: SPACING_XS,
    borderBottomStyle: "solid",
    borderBottomWidth: RING_SM_PX,
    borderBottomColor: VAR_ACCENT,
    fontSize: CAPTION_SIZE_PX,
    fontWeight: WEIGHT_SEMIBOLD,
    color: VAR_TEXT_SECONDARY,
    textTransform: "uppercase",
};

const BOARD_CARD: IStyle<string> = {
    boxSizing: "border-box",
    padding: SPACING_SM,
    borderRadius: RADIUS_CONTROL_PX,
    borderStyle: "solid",
    borderWidth: HAIRLINE_PX,
    borderColor: VAR_BORDER,
    backgroundColor: VAR_BG,
    color: VAR_TEXT_PRIMARY,
    fontSize: BODY2_SIZE_PX,
};

const EMPTY_NOTE: IStyle<string> = {
    fontSize: CAPTION_SIZE_PX,
    color: VAR_TEXT_SECONDARY,
};

export { BOARD, BOARD_CARD, COLUMN_BOX, COLUMN_TITLE, EMPTY_NOTE };
