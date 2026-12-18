import type { IStyle } from "../style/style.interfaces";
import {
    CAPTION_SIZE_PX,
    FONT_STACK,
    HEADING2_SIZE_PX,
    RADIUS_CONTROL_PX,
    SPACING_LG,
    SPACING_MD,
    SPACING_XL,
    SPACING_XS,
    VAR_ACCENT,
    VAR_TEXT_PRIMARY,
    VAR_TEXT_SECONDARY,
    WEIGHT_BOLD,
} from "../tokens/tokens.consts";

const BANNER: IStyle<string> = {
    display: "flex",
    flexDirection: "row",
    flexWrap: "wrap",
    gap: SPACING_MD,
};

const CARD: IStyle<string> = {
    display: "flex",
    flexDirection: "row",
    alignItems: "stretch",
    flexGrow: 1,
    boxSizing: "border-box",
    minWidth: `calc(${SPACING_XL} * 5)`,
    fontFamily: FONT_STACK,
};

const CARD_RULE: IStyle<string> = {
    width: SPACING_XS,
    flexShrink: 0,
    borderRadius: RADIUS_CONTROL_PX,
    backgroundColor: VAR_ACCENT,
};

const CARD_BODY: IStyle<string> = {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    textAlign: "center",
    flexGrow: 1,
    gap: SPACING_XS,
    paddingTop: SPACING_MD,
    paddingBottom: SPACING_MD,
    paddingLeft: SPACING_LG,
    paddingRight: SPACING_LG,
};

const CARD_LABEL: IStyle<string> = {
    fontSize: CAPTION_SIZE_PX,
    color: VAR_TEXT_SECONDARY,
};

const CARD_VALUE: IStyle<string> = {
    fontSize: HEADING2_SIZE_PX,
    fontWeight: WEIGHT_BOLD,
    color: VAR_TEXT_PRIMARY,
};

const CARD_SUB: IStyle<string> = {
    fontSize: CAPTION_SIZE_PX,
    color: VAR_TEXT_SECONDARY,
};

export {
    BANNER,
    CARD,
    CARD_BODY,
    CARD_LABEL,
    CARD_RULE,
    CARD_SUB,
    CARD_VALUE,
};
