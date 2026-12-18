import {
    CORAL_RED,
    DARK_CYAN,
    DARK_NAVY_SURFACE,
    DEEP_NAVY,
    PALE_GRAY,
    PLATINUM_GRAY,
    PURE_WHITE,
    ROLE_INSPECT_FILL,
    SCRIM,
    SEMANTIC_DARK_BORDER,
    SEVERITY_HIGH_FILL,
    STATUS_CLOSED,
} from "../tokens/tokens.consts";
import type {
    TChange,
    TDark,
    TDarkQuery,
    TDarkThemeCss,
    TLight,
    TLightThemeCss,
} from "./theme.types";

const LIGHT: TLight = "light";

const DARK: TDark = "dark";

const DARK_QUERY: TDarkQuery = "(prefers-color-scheme: dark)";

const CHANGE: TChange = "change";

const LIGHT_THEME_CSS: TLightThemeCss = `:root{--bg:${PURE_WHITE};${
    "--surface:"
}${PALE_GRAY};--text-primary:${DEEP_NAVY};--text-secondary:${DARK_CYAN};${
    "--border:"
}${PLATINUM_GRAY};--accent:${CORAL_RED};--accent-secondary:${DARK_CYAN};${
    "--on-accent:"
}${PURE_WHITE};--status-open:${CORAL_RED};--status-closed:${STATUS_CLOSED};${
    "--severity-high-fill:"
}${SEVERITY_HIGH_FILL};--severity-high-text:${PURE_WHITE};${
    "--role-inspect-fill:"
}${ROLE_INSPECT_FILL};--role-inspect-text:${PURE_WHITE};--scrim:${SCRIM}}`;

const DARK_THEME_CSS: TDarkThemeCss = `:root{--bg:${DEEP_NAVY};${
    "--surface:"
}${DARK_NAVY_SURFACE};--text-primary:${PURE_WHITE};${
    "--text-secondary:"
}${PLATINUM_GRAY};--border:${SEMANTIC_DARK_BORDER};--accent:${CORAL_RED};${
    "--accent-secondary:"
}${DARK_CYAN};--on-accent:${PURE_WHITE};--status-open:${CORAL_RED};${
    "--status-closed:"
}${STATUS_CLOSED};--severity-high-fill:${SEVERITY_HIGH_FILL};${
    "--severity-high-text:"
}${PURE_WHITE};--role-inspect-fill:${ROLE_INSPECT_FILL};${
    "--role-inspect-text:"
}${PURE_WHITE};--scrim:${SCRIM}}`;

export {
    CHANGE,
    DARK,
    DARK_QUERY,
    DARK_THEME_CSS,
    LIGHT,
    LIGHT_THEME_CSS,
};
