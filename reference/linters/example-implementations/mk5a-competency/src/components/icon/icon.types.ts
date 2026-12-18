type TViewBox = "0 0 24 24";

type TStrokeWidth = 2;

type TPathCheck = "M20 6 9 17l-5-5";

type TPathChevronDown = "m6 9 6 6 6-6";

type TPathBar = "M5 12h14";

type TPathStem = "M12 5v14";

type TPathCloseFall = "M18 6 6 18";

type TPathCloseRise = "m6 6 12 12";

type TPathSearchStem = "m21 21-4.3-4.3";

type TPathCameraBody =
    `M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9${
        "a2 2 0 0 0-2-2h-3l-2.5-3z"
    }`;

type TPathImageRidge = "m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21";

type TPathMenuTop = "M4 6h16";

type TPathMenuMid = "M4 12h16";

type TPathMenuLow = "M4 18h16";

export type {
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
};
