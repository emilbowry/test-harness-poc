import type { IStyle } from "../style/style.interfaces.js";
import {
    COLOR_BORDER,
    COLOR_SURFACE,
} from "../tokens/tokens.consts.js";

const SURFACE: IStyle = {
    padding: 18,
    borderStyle: "solid",
    borderWidth: 1,
    borderColor: COLOR_BORDER,
    borderRadius: 12,
    backgroundColor: COLOR_SURFACE,
};

export { SURFACE };
