import type {
    TAppTitle,
    TVarTextPrimaryFaded,
    TBody1SizePx,
    TBody2SizePx,
    TCaptionSizePx,
    TClosedOpacity,
    TControlHeightPx,
    TControlHeightRem,
    TControlSizePx,
    TControlSmRem,
    TCoralRed,
    TDarkBorderRgba,
    TDarkCyan,
    TDarkNavySurface,
    TDarkerNavy,
    TDeepNavy,
    TDisabledOpacity,
    TFontFallback,
    TFontFamily,
    TFontStack,
    TFontWeightBold,
    TFontWeightMedium,
    TFontWeightRegular,
    TFontWeightSemibold,
    THairlinePx,
    THeading1SizePx,
    THeading2SizePx,
    TPaleGray,
    TPlatinumGray,
    TPureWhite,
    TRadiusControlPx,
    TRoleInspectFill,
    TRoleReworkFill,
    TRoleVerifyFill,
    TScrim,
    TSeverityHighFill,
    TSeverityLowFill,
    TSeverityMediumFill,
    TSpacingXlPx,
    TSpacingXsPx,
    TStatusClosed,
    TVarAccent,
    TVarAccentGhost,
    TVarAccentSecondary,
    TVarBg,
    TVarBorder,
    TVarOnAccent,
    TVarRoleInspectFill,
    TVarRoleInspectText,
    TVarScrim,
    TVarSeverityHighFill,
    TVarSeverityHighText,
    TVarStatusClosed,
    TVarStatusOpen,
    TVarSurface,
    TVarTextPrimary,
    TVarTextSecondary,
    TZeroPx,
} from "./tokens.types";

const APP_TITLE: TAppTitle = "Visaris Competency Log";

const DEEP_NAVY: TDeepNavy = "0 31 62";

const PURE_WHITE: TPureWhite = "255 255 255";

const PALE_GRAY: TPaleGray = "241 239 239";

const PLATINUM_GRAY: TPlatinumGray = "229 229 229";

const CORAL_RED: TCoralRed = "255 87 62";

const DARK_CYAN: TDarkCyan = "31 111 120";

const DARK_NAVY_SURFACE: TDarkNavySurface = "0 43 86";

const DARKER_NAVY: TDarkerNavy = "0 21 42";

const SEMANTIC_LIGHT_BG: TPureWhite = "255 255 255";

const SEMANTIC_LIGHT_SURFACE: TPaleGray = "241 239 239";

const SEMANTIC_LIGHT_TEXT_PRIMARY: TDeepNavy = "0 31 62";

const SEMANTIC_LIGHT_TEXT_SECONDARY: TDarkCyan = "31 111 120";

const SEMANTIC_LIGHT_BORDER: TPlatinumGray = "229 229 229";

const SEMANTIC_LIGHT_ACCENT: TCoralRed = "255 87 62";

const SEMANTIC_LIGHT_ACCENT_SECONDARY: TDarkCyan = "31 111 120";

const SEMANTIC_DARK_BG: TDeepNavy = "0 31 62";

const SEMANTIC_DARK_SURFACE: TDarkNavySurface = "0 43 86";

const SEMANTIC_DARK_TEXT_PRIMARY: TPureWhite = "255 255 255";

const SEMANTIC_DARK_TEXT_SECONDARY: TPlatinumGray = "229 229 229";

const SEMANTIC_DARK_BORDER: TDarkBorderRgba = "255 255 255 / 0.10";

const SEMANTIC_DARK_ACCENT: TCoralRed = "255 87 62";

const SEMANTIC_DARK_ACCENT_SECONDARY: TDarkCyan = "31 111 120";

const STATUS_OPEN: TCoralRed = "255 87 62";

const STATUS_CLOSED: TStatusClosed = "142 142 147";

const SCRIM: TScrim = "0 31 62 / 0.4";

const CLOSED_OPACITY: TClosedOpacity = 0.6;

const DISABLED_OPACITY: TDisabledOpacity = 0.4;

const SEVERITY_LOW_FILL: TSeverityLowFill = "242 194 0";

const SEVERITY_LOW_TEXT: TDeepNavy = "0 31 62";

const SEVERITY_MEDIUM_FILL: TSeverityMediumFill = "242 140 0";

const SEVERITY_MEDIUM_TEXT: TDeepNavy = "0 31 62";

const SEVERITY_HIGH_FILL: TSeverityHighFill = "229 52 30";

const SEVERITY_HIGH_TEXT: TPureWhite = "255 255 255";

const ROLE_ADMIN_FILL: TDeepNavy = "0 31 62";

const ROLE_ADMIN_TEXT: TPureWhite = "255 255 255";

const ROLE_INSPECT_FILL: TRoleInspectFill = "59 130 246";

const ROLE_INSPECT_TEXT: TPureWhite = "255 255 255";

const ROLE_REWORK_FILL: TRoleReworkFill = "124 58 237";

const ROLE_REWORK_TEXT: TPureWhite = "255 255 255";

const ROLE_VERIFY_FILL: TRoleVerifyFill = "16 185 129";

const ROLE_VERIFY_TEXT: TPureWhite = "255 255 255";

const VAR_BG: TVarBg = "rgb(var(--bg))";

const VAR_SURFACE: TVarSurface = "rgb(var(--surface))";

const VAR_TEXT_PRIMARY: TVarTextPrimary = "rgb(var(--text-primary))";

const VAR_TEXT_PRIMARY_FADED: TVarTextPrimaryFaded =
    "rgb(var(--text-primary) / 0.55)";

const VAR_TEXT_SECONDARY: TVarTextSecondary =
    "rgb(var(--text-secondary))";

const VAR_BORDER: TVarBorder = "rgb(var(--border))";

const VAR_ACCENT: TVarAccent = "rgb(var(--accent))";

const VAR_ACCENT_SECONDARY: TVarAccentSecondary =
    "rgb(var(--accent-secondary))";

const VAR_ACCENT_GHOST: TVarAccentGhost = "rgb(var(--accent) / 0.3)";

const VAR_ON_ACCENT: TVarOnAccent = "rgb(var(--on-accent))";

const VAR_STATUS_OPEN: TVarStatusOpen = "rgb(var(--status-open))";

const VAR_STATUS_CLOSED: TVarStatusClosed = "rgb(var(--status-closed))";

const VAR_SEVERITY_HIGH_FILL: TVarSeverityHighFill =
    "rgb(var(--severity-high-fill))";

const VAR_SEVERITY_HIGH_TEXT: TVarSeverityHighText =
    "rgb(var(--severity-high-text))";

const VAR_ROLE_INSPECT_FILL: TVarRoleInspectFill =
    "rgb(var(--role-inspect-fill))";

const VAR_ROLE_INSPECT_TEXT: TVarRoleInspectText =
    "rgb(var(--role-inspect-text))";

const VAR_SCRIM: TVarScrim = "rgb(var(--scrim))";

const FONT_FAMILY: TFontFamily = "Montserrat";

const FONT_FALLBACK: TFontFallback =
    "system-ui, -apple-system, Segoe UI, Roboto, sans-serif";

const FONT_STACK: TFontStack =
    "Montserrat, system-ui, -apple-system, Segoe UI, Roboto, sans-serif";

const WEIGHT_REGULAR: TFontWeightRegular = 400;

const FONT_WEIGHT_MEDIUM: TFontWeightMedium = 500;

const WEIGHT_SEMIBOLD: TFontWeightSemibold = 600;

const WEIGHT_BOLD: TFontWeightBold = 700;

const HEADING1_SIZE_PX: THeading1SizePx = "28px";

const HEADING2_SIZE_PX: THeading2SizePx = "22px";

const BODY1_SIZE_PX: TBody1SizePx = "16px";

const BODY2_SIZE_PX: TBody2SizePx = "14px";

const CAPTION_SIZE_PX: TCaptionSizePx = "12px";

const CONTROL_SIZE_PX: TControlSizePx = "20px";

const CONTROL_HEIGHT: TControlHeightPx = "40px";

const CONTROL_HEIGHT_REM: TControlHeightRem = "2.5rem";

const CONTROL_SM_REM: TControlSmRem = "2rem";

const RADIUS_CONTROL_PX: TRadiusControlPx = "8px";

const RADIUS_CARD: TCaptionSizePx = "12px";

const STATUS_DOT_SIZE: TRadiusControlPx = "8px";

const SPACING_XS: TSpacingXsPx = "4px";

const SPACING_SM: TRadiusControlPx = "8px";

const SPACING_MD: TCaptionSizePx = "12px";

const SPACING_LG: TBody1SizePx = "16px";

const SPACING_XL: TSpacingXlPx = "24px";

const HAIRLINE_PX: THairlinePx = "1px";

const ZERO_PX: TZeroPx = "0px";

export {
    APP_TITLE,
    BODY1_SIZE_PX,
    BODY2_SIZE_PX,
    CAPTION_SIZE_PX,
    CLOSED_OPACITY,
    CONTROL_HEIGHT,
    CONTROL_HEIGHT_REM,
    CONTROL_SIZE_PX,
    CONTROL_SM_REM,
    CORAL_RED,
    DARKER_NAVY,
    DARK_CYAN,
    DARK_NAVY_SURFACE,
    DEEP_NAVY,
    DISABLED_OPACITY,
    FONT_FALLBACK,
    FONT_FAMILY,
    FONT_STACK,
    FONT_WEIGHT_MEDIUM,
    HAIRLINE_PX,
    HEADING1_SIZE_PX,
    HEADING2_SIZE_PX,
    PALE_GRAY,
    PLATINUM_GRAY,
    PURE_WHITE,
    RADIUS_CARD,
    RADIUS_CONTROL_PX,
    ROLE_ADMIN_FILL,
    ROLE_ADMIN_TEXT,
    ROLE_INSPECT_FILL,
    ROLE_INSPECT_TEXT,
    ROLE_REWORK_FILL,
    ROLE_REWORK_TEXT,
    ROLE_VERIFY_FILL,
    ROLE_VERIFY_TEXT,
    SCRIM,
    SEMANTIC_DARK_ACCENT,
    SEMANTIC_DARK_ACCENT_SECONDARY,
    SEMANTIC_DARK_BG,
    SEMANTIC_DARK_BORDER,
    SEMANTIC_DARK_SURFACE,
    SEMANTIC_DARK_TEXT_PRIMARY,
    SEMANTIC_DARK_TEXT_SECONDARY,
    SEMANTIC_LIGHT_ACCENT,
    SEMANTIC_LIGHT_ACCENT_SECONDARY,
    SEMANTIC_LIGHT_BG,
    SEMANTIC_LIGHT_BORDER,
    SEMANTIC_LIGHT_SURFACE,
    SEMANTIC_LIGHT_TEXT_PRIMARY,
    SEMANTIC_LIGHT_TEXT_SECONDARY,
    SEVERITY_HIGH_FILL,
    SEVERITY_HIGH_TEXT,
    SEVERITY_LOW_FILL,
    SEVERITY_LOW_TEXT,
    SEVERITY_MEDIUM_FILL,
    SEVERITY_MEDIUM_TEXT,
    SPACING_LG,
    SPACING_MD,
    SPACING_SM,
    SPACING_XL,
    SPACING_XS,
    STATUS_CLOSED,
    STATUS_DOT_SIZE,
    STATUS_OPEN,
    VAR_ACCENT,
    VAR_ACCENT_GHOST,
    VAR_ACCENT_SECONDARY,
    VAR_BG,
    VAR_BORDER,
    VAR_ON_ACCENT,
    VAR_ROLE_INSPECT_FILL,
    VAR_ROLE_INSPECT_TEXT,
    VAR_SCRIM,
    VAR_SEVERITY_HIGH_FILL,
    VAR_SEVERITY_HIGH_TEXT,
    VAR_STATUS_CLOSED,
    VAR_STATUS_OPEN,
    VAR_SURFACE,
    VAR_TEXT_PRIMARY,
    VAR_TEXT_PRIMARY_FADED,
    VAR_TEXT_SECONDARY,
    WEIGHT_BOLD,
    WEIGHT_REGULAR,
    WEIGHT_SEMIBOLD,
    ZERO_PX
};
