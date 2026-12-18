import type { IStyle } from "../style/style.interfaces";
import {
    BODY2_SIZE_PX,
    FONT_STACK,
    VAR_TEXT_PRIMARY,
} from "../tokens/tokens.consts";

const FILE: IStyle<string> = {
    fontSize: BODY2_SIZE_PX,
    fontFamily: FONT_STACK,
    color: VAR_TEXT_PRIMARY,
};

export { FILE };
