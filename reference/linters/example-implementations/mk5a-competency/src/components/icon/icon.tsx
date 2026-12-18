import { CONTROL_SIZE_PX } from "../tokens/tokens.consts";
import {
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
} from "./icon.consts";
import type { IIcon } from "./icon.interfaces";

const IconCheck: IIcon = (...props) => (
    <svg
        {...props[0]}
        width={CONTROL_SIZE_PX}
        height={CONTROL_SIZE_PX}
        viewBox={VIEW_BOX}
        fill="none"
        stroke="currentColor"
        strokeWidth={STROKE_WIDTH}
        strokeLinecap="round"
        strokeLinejoin="round"
    >
        <path d={ICON_CHECK} />
    </svg>
);

const IconMinus: IIcon = (...props) => (
    <svg
        {...props[0]}
        width={CONTROL_SIZE_PX}
        height={CONTROL_SIZE_PX}
        viewBox={VIEW_BOX}
        fill="none"
        stroke="currentColor"
        strokeWidth={STROKE_WIDTH}
        strokeLinecap="round"
        strokeLinejoin="round"
    >
        <path d={ICON_BAR} />
    </svg>
);

const IconChevronDown: IIcon = (...props) => (
    <svg
        {...props[0]}
        width={CONTROL_SIZE_PX}
        height={CONTROL_SIZE_PX}
        viewBox={VIEW_BOX}
        fill="none"
        stroke="currentColor"
        strokeWidth={STROKE_WIDTH}
        strokeLinecap="round"
        strokeLinejoin="round"
    >
        <path d={ICON_CHEVRON_DOWN} />
    </svg>
);

const IconPlus: IIcon = (...props) => (
    <svg
        {...props[0]}
        width={CONTROL_SIZE_PX}
        height={CONTROL_SIZE_PX}
        viewBox={VIEW_BOX}
        fill="none"
        stroke="currentColor"
        strokeWidth={STROKE_WIDTH}
        strokeLinecap="round"
        strokeLinejoin="round"
    >
        <path d={ICON_BAR} />
        <path d={ICON_STEM} />
    </svg>
);

const IconSearch: IIcon = (...props) => (
    <svg
        {...props[0]}
        width={CONTROL_SIZE_PX}
        height={CONTROL_SIZE_PX}
        viewBox={VIEW_BOX}
        fill="none"
        stroke="currentColor"
        strokeWidth={STROKE_WIDTH}
        strokeLinecap="round"
        strokeLinejoin="round"
    >
        <circle cx={11} cy={11} r={8} />
        <path d={ICON_SEARCH_STEM} />
    </svg>
);

const IconClose: IIcon = (...props) => (
    <svg
        {...props[0]}
        width={CONTROL_SIZE_PX}
        height={CONTROL_SIZE_PX}
        viewBox={VIEW_BOX}
        fill="none"
        stroke="currentColor"
        strokeWidth={STROKE_WIDTH}
        strokeLinecap="round"
        strokeLinejoin="round"
    >
        <path d={ICON_CLOSE_FALL} />
        <path d={ICON_CLOSE_RISE} />
    </svg>
);

const IconCamera: IIcon = (...props) => (
    <svg
        {...props[0]}
        width={CONTROL_SIZE_PX}
        height={CONTROL_SIZE_PX}
        viewBox={VIEW_BOX}
        fill="none"
        stroke="currentColor"
        strokeWidth={STROKE_WIDTH}
        strokeLinecap="round"
        strokeLinejoin="round"
    >
        <path d={ICON_CAMERA_BODY} />
        <circle cx={12} cy={13} r={3} />
    </svg>
);

const IconImage: IIcon = (...props) => (
    <svg
        {...props[0]}
        width={CONTROL_SIZE_PX}
        height={CONTROL_SIZE_PX}
        viewBox={VIEW_BOX}
        fill="none"
        stroke="currentColor"
        strokeWidth={STROKE_WIDTH}
        strokeLinecap="round"
        strokeLinejoin="round"
    >
        <rect width={18} height={18} x={3} y={3} rx={2} ry={2} />
        <circle cx={9} cy={9} r={2} />
        <path d={ICON_IMAGE_RIDGE} />
    </svg>
);

const IconMenu: IIcon = (...props) => (
    <svg
        {...props[0]}
        width={CONTROL_SIZE_PX}
        height={CONTROL_SIZE_PX}
        viewBox={VIEW_BOX}
        fill="none"
        stroke="currentColor"
        strokeWidth={STROKE_WIDTH}
        strokeLinecap="round"
        strokeLinejoin="round"
    >
        <path d={ICON_MENU_TOP} />
        <path d={ICON_MENU_MID} />
        <path d={ICON_MENU_LOW} />
    </svg>
);

export {
    IconCamera,
    IconCheck,
    IconChevronDown,
    IconClose,
    IconImage,
    IconMenu,
    IconMinus,
    IconPlus,
    IconSearch,
};
