import type { IStyle } from "../style/style.interfaces";
import {
    BODY1_SIZE_PX,
    CLOSED_OPACITY,
    FONT_STACK,
    VAR_TEXT_PRIMARY,
    SPACING_MD,
    SPACING_SM,
    SPACING_XS,
    WEIGHT_SEMIBOLD,
    ZERO_PX,
} from "../tokens/tokens.consts";

const ROW: IStyle<string> = {
    display: "flex",
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: SPACING_SM,
    padding: SPACING_MD,
    backgroundColor: "transparent",
};

const ROW_CLOSED: IStyle<string> = {
    ...ROW,
    opacity: CLOSED_OPACITY,
};

const LEAD: IStyle<string> = {
    display: "flex",
    flexDirection: "row",
    alignItems: "flex-start",
    gap: SPACING_SM,
};

const BODY: IStyle<string> = {
    display: "flex",
    flexDirection: "column",
    gap: SPACING_XS,
};

const HEADER: IStyle<string> = {
    display: "flex",
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: SPACING_XS,
};

const TITLE: IStyle<string> = {
    color: VAR_TEXT_PRIMARY,
    fontSize: BODY1_SIZE_PX,
    fontWeight: WEIGHT_SEMIBOLD,
    fontFamily: FONT_STACK,
};

const PILLS: IStyle<string> = {
    display: "inline-flex",
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: SPACING_XS,
    listStyleType: "none",
    margin: ZERO_PX,
    paddingLeft: ZERO_PX,
};

const PILL_ITEM: IStyle<string> = {
    display: "inline-flex",
    alignItems: "center",
};

const TRAIL: IStyle<string> = {
    display: "flex",
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING_SM,
};

export {
    BODY,
    HEADER,
    LEAD,
    PILL_ITEM,
    PILLS,
    ROW,
    ROW_CLOSED,
    TITLE,
    TRAIL,
};
