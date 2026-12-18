import type { IStyle } from "../style/style.interfaces";
import { VAR_SCRIM, ZERO_PX } from "../tokens/tokens.consts";
import { Z_OVERLAY } from "./overlay.consts";

const SCRIM: IStyle<string> = {
    position: "fixed",
    top: ZERO_PX,
    left: ZERO_PX,
    right: ZERO_PX,
    bottom: ZERO_PX,
    backgroundColor: VAR_SCRIM,
    zIndex: Z_OVERLAY,
};

export { SCRIM };
