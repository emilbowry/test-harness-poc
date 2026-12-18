import type {
    TCoralRed,
    TDeepNavy,
    TDisabledOpacity,
    TFontStack,
    TMutedGray,
    TPaleGray,
    TPlatinumGray,
    TPureWhite,
} from "./tokens.types.js";

const COLOR_TEXT: TDeepNavy = "rgb(0 31 62)";

const COLOR_BACKGROUND: TPaleGray = "rgb(241 239 239)";

const COLOR_BORDER: TPlatinumGray = "rgb(229 229 229)";

const COLOR_ACCENT: TCoralRed = "rgb(255 87 62)";

const COLOR_UNAVAILABLE: TMutedGray = "rgb(142 142 147)";

const COLOR_SURFACE: TPureWhite = "rgb(255 255 255)";

const FONT_STACK: TFontStack =
    "Montserrat, system-ui, -apple-system, Segoe UI, Roboto, sans-serif";

const DISABLED_OPACITY: TDisabledOpacity = 0.4;

export {
    COLOR_ACCENT,
    COLOR_BACKGROUND,
    COLOR_BORDER,
    COLOR_SURFACE,
    COLOR_TEXT,
    COLOR_UNAVAILABLE,
    DISABLED_OPACITY,
    FONT_STACK,
};
