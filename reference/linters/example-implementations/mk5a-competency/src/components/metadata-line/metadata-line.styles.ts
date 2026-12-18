import type { IStyle } from "../style/style.interfaces";
import {
    CAPTION_SIZE_PX,
    FONT_STACK,
    VAR_TEXT_SECONDARY,
} from "../tokens/tokens.consts";

const lineStyle: IStyle<string> = {
    color: VAR_TEXT_SECONDARY,
    fontSize: CAPTION_SIZE_PX,
    fontFamily: FONT_STACK,
};

export { lineStyle };
