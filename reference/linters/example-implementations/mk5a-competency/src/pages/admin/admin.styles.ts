import type { IStyle } from "../../components/style/style.interfaces";
import type { TSwatchRow } from "./admin.types";
import {
    CAPTION_SIZE_PX,
    RADIUS_CONTROL_PX,
    SPACING_LG,
    VAR_ACCENT,
    VAR_ACCENT_SECONDARY,
    VAR_STATUS_CLOSED,
} from "../../components/tokens/tokens.consts";

const PIE_ROW: IStyle<string> = {
    display: "flex",
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING_LG,
};

const SWATCH_A: IStyle<string> = {
    width: CAPTION_SIZE_PX,
    height: CAPTION_SIZE_PX,
    borderRadius: RADIUS_CONTROL_PX,
    backgroundColor: VAR_ACCENT,
};

const SWATCH_B: IStyle<string> = {
    ...SWATCH_A,
    backgroundColor: VAR_ACCENT_SECONDARY,
};

const SWATCH_C: IStyle<string> = {
    ...SWATCH_A,
    backgroundColor: VAR_STATUS_CLOSED,
};

const SWATCHES: TSwatchRow = [
    SWATCH_A,
    SWATCH_B,
    SWATCH_C,
];

export { PIE_ROW, SWATCHES, SWATCH_A, SWATCH_B, SWATCH_C };
