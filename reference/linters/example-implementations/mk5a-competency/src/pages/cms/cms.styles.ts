import type { IStyle } from "../../components/style/style.interfaces";
import {
    VAR_TEXT_SECONDARY,
    SPACING_XS,
} from "../../components/tokens/tokens.consts";

const SHEET: IStyle<string> = {
    display: "block",
    marginBottom: SPACING_XS,
    color: VAR_TEXT_SECONDARY,
};

export { SHEET };
