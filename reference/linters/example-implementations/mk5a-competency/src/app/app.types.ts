import type {
    TFontStack,
    THeading2SizePx,
    TVarAccent,
    TVarBg,
    TVarOnAccent,
    TVarTextPrimary,
} from "../components/tokens/tokens.types";

type TLabels = [
    "Home",
    "Submit task",
    "Task History",
    "User Guide",
    "CMS Technical Documentation",
    "Admin",
];

type TAppCss = `body{margin:0;background:${TVarBg};${
    "color:"
}${TVarTextPrimary};${
    "font-family:"
}${TFontStack}}${
    "h2{margin:0 0 12px;font-size:"
}${THeading2SizePx}${
    "}h3{margin:16px 0 8px;font-size:16px}"
}${
    "input[type=file]::file-selector-button{border:none;"
}${
    "border-radius:16px;padding:8px 16px;margin-right:8px;background:"
}${TVarAccent}${
    ";color:"
}${TVarOnAccent}${
    ";font-weight:600;cursor:pointer;font-family:"
}${TFontStack}}`;

type TWtTabs = "wt-tabs";

export type { TAppCss, TLabels, TWtTabs };
