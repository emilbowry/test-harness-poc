import type { IStyle } from "../style/style.interfaces";
import {
    HAIRLINE_PX,
    RADIUS_CARD,
    SPACING_MD,
    SPACING_XL,
    VAR_BG,
    VAR_BORDER,
} from "../tokens/tokens.consts";
import { CENTRE, DIALOG_WIDTH, HALF } from "./modal-dialog.consts";

const DIALOG: IStyle<string> = {
    position: "fixed",
    top: HALF,
    left: HALF,
    transform: CENTRE,
    width: DIALOG_WIDTH,
    boxSizing: "border-box",
    display: "flex",
    flexDirection: "column",
    gap: SPACING_MD,
    padding: SPACING_XL,
    backgroundColor: VAR_BG,
    borderStyle: "solid",
    borderWidth: HAIRLINE_PX,
    borderColor: VAR_BORDER,
    borderRadius: RADIUS_CARD,
};

export { DIALOG };
