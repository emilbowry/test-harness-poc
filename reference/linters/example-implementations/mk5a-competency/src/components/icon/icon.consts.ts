import type {
    TPathBar,
    TPathCameraBody,
    TPathCheck,
    TPathChevronDown,
    TPathCloseFall,
    TPathCloseRise,
    TPathImageRidge,
    TPathMenuLow,
    TPathMenuMid,
    TPathMenuTop,
    TPathSearchStem,
    TPathStem,
    TStrokeWidth,
    TViewBox,
} from "./icon.types";

const VIEW_BOX: TViewBox = "0 0 24 24";

const STROKE_WIDTH: TStrokeWidth = 2;

const ICON_CHECK: TPathCheck = "M20 6 9 17l-5-5";

const ICON_CHEVRON_DOWN: TPathChevronDown = "m6 9 6 6 6-6";

const ICON_BAR: TPathBar = "M5 12h14";

const ICON_STEM: TPathStem = "M12 5v14";

const ICON_CLOSE_FALL: TPathCloseFall = "M18 6 6 18";

const ICON_CLOSE_RISE: TPathCloseRise = "m6 6 12 12";

const ICON_SEARCH_STEM: TPathSearchStem = "m21 21-4.3-4.3";

const ICON_CAMERA_BODY: TPathCameraBody =
    `M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9${
        "a2 2 0 0 0-2-2h-3l-2.5-3z"
    }`;

const ICON_IMAGE_RIDGE: TPathImageRidge =
    "m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21";

const ICON_MENU_TOP: TPathMenuTop = "M4 6h16";

const ICON_MENU_MID: TPathMenuMid = "M4 12h16";

const ICON_MENU_LOW: TPathMenuLow = "M4 18h16";

export {
    ICON_BAR,
    ICON_CAMERA_BODY,
    ICON_CHECK,
    ICON_CHEVRON_DOWN,
    ICON_CLOSE_FALL,
    ICON_CLOSE_RISE,
    ICON_IMAGE_RIDGE,
    ICON_MENU_LOW,
    ICON_MENU_MID,
    ICON_MENU_TOP,
    ICON_SEARCH_STEM,
    ICON_STEM,
    STROKE_WIDTH,
    VIEW_BOX,
};
