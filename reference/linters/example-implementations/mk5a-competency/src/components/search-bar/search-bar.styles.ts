import type { IStyle } from "../style/style.interfaces";
import {
    CONTROL_SIZE_PX,
    VAR_TEXT_SECONDARY,
    SPACING_SM,
} from "../tokens/tokens.consts";

const SEARCH_BAR_ROW: IStyle<string> = {
    display: "flex",
    alignItems: "center",
    gap: SPACING_SM,
};

const SEARCH_BAR_ICON: IStyle<string> = {
    color: VAR_TEXT_SECONDARY,
    display: "block",
    minWidth: CONTROL_SIZE_PX,
};

export { SEARCH_BAR_ICON, SEARCH_BAR_ROW };
