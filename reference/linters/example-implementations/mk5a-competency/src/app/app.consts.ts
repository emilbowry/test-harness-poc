import {
    FONT_STACK,
    HEADING2_SIZE_PX,
    VAR_ACCENT,
    VAR_BG,
    VAR_ON_ACCENT,
    VAR_TEXT_PRIMARY,
} from "../components/tokens/tokens.consts";
import type { TAppCss, TLabels, TWtTabs } from "./app.types";

const LABELS: TLabels = [
    "Home",
    "Submit task",
    "Task History",
    "User Guide",
    "CMS Technical Documentation",
    "Admin",
];

const APP_CSS: TAppCss = `body{margin:0;background:${VAR_BG};${
    "color:"
}${VAR_TEXT_PRIMARY};${
    "font-family:"
}${FONT_STACK}}${
    "h2{margin:0 0 12px;font-size:"
}${HEADING2_SIZE_PX}${
    "}h3{margin:16px 0 8px;font-size:16px}"
}${
    "input[type=file]::file-selector-button{border:none;"
}${
    "border-radius:16px;padding:8px 16px;margin-right:8px;background:"
}${VAR_ACCENT}${
    ";color:"
}${VAR_ON_ACCENT}${
    ";font-weight:600;cursor:pointer;font-family:"
}${FONT_STACK}}`;

const WT_TABS: TWtTabs = "wt-tabs";

export { APP_CSS, LABELS, WT_TABS };
