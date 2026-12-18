import type { IStyle } from "../components/style/style.interfaces";
import {
    HAIRLINE_PX,
    HEADING1_SIZE_PX,
    SPACING_LG,
    SPACING_MD,
    SPACING_XL,
    VAR_BG,
    VAR_BORDER,
    ZERO_PX,
} from "../components/tokens/tokens.consts";

const HEADER_BAR: IStyle<string> = {
    boxSizing: "border-box",
    paddingTop: SPACING_LG,
    paddingBottom: ZERO_PX,
    paddingLeft: SPACING_XL,
    paddingRight: SPACING_XL,
    backgroundColor: VAR_BG,
    borderBottomStyle: "solid",
    borderBottomWidth: HAIRLINE_PX,
    borderBottomColor: VAR_BORDER,
};

const TOP_ROW: IStyle<string> = {
    display: "flex",
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING_MD,
};

const TITLE_TEXT: IStyle<string> = {
    marginTop: ZERO_PX,
    marginBottom: ZERO_PX,
    fontSize: HEADING1_SIZE_PX,
};

const PANEL: IStyle<string> = {
    padding: SPACING_XL,
};

export { HEADER_BAR, PANEL, TITLE_TEXT, TOP_ROW };
