import { RING_MD_PX, ROUND_PERCENT } from "../spinner/spinner.consts";
import type { IStyle } from "../style/style.interfaces";
import {
    HEADING1_SIZE_PX,
    HEADING2_SIZE_PX,
    VAR_ACCENT,
    VAR_BG,
    VAR_BORDER,
} from "../tokens/tokens.consts";
import { TRACK_WIDTH } from "./toggle.consts";

const TRACK_OFF: IStyle<string> = {
    position: "relative",
    display: "inline-flex",
    flexShrink: 0,
    boxSizing: "border-box",
    width: TRACK_WIDTH,
    height: HEADING1_SIZE_PX,
    borderRadius: `calc(${HEADING1_SIZE_PX} / 2)`,
    backgroundColor: VAR_BORDER,
};

const TRACK_ON: IStyle<string> = {
    ...TRACK_OFF,
    backgroundColor: VAR_ACCENT,
};

const THUMB_OFF: IStyle<string> = {
    position: "absolute",
    top: RING_MD_PX,
    left: RING_MD_PX,
    width: HEADING2_SIZE_PX,
    height: HEADING2_SIZE_PX,
    borderRadius: ROUND_PERCENT,
    backgroundColor: VAR_BG,
};

const THUMB_ON: IStyle<string> = {
    ...THUMB_OFF,
    left: `calc(${TRACK_WIDTH} - ${HEADING2_SIZE_PX} - ${RING_MD_PX})`,
};

export { THUMB_OFF, THUMB_ON, TRACK_OFF, TRACK_ON };
