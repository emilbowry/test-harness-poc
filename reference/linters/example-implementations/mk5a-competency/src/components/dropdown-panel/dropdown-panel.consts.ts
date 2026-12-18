import type {
    TOffset,
    TPanelKeyframes,
    TPanelWidth,
    TZIndex,
} from "./dropdown-panel.types";

const Z_INDEX: TZIndex = 110;

const OFFSET: TOffset = 6;

const PANEL_WIDTH: TPanelWidth = "220px";

const PANEL_KEYFRAMES: TPanelKeyframes =
    `@keyframes dropdown-panel-in{from{opacity:0;${
        "transform:translateY(-4px)"
    }}to{opacity:1;transform:translateY(0)}}`;

export { OFFSET, PANEL_KEYFRAMES, PANEL_WIDTH, Z_INDEX };
