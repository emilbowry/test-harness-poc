import type { IStyle } from "../style/style.interfaces";
import { FULL_WIDTH } from "../text-input/text-input.consts";
import {
    CAPTION_SIZE_PX,
    FONT_STACK,
    SPACING_SM,
    SPACING_XL,
    VAR_ACCENT,
    VAR_BORDER,
    VAR_TEXT_PRIMARY,
    VAR_TEXT_SECONDARY,
    WEIGHT_SEMIBOLD,
} from "../tokens/tokens.consts";
import type { TGrowOf } from "./bar-chart.types";

const CHART: IStyle<string> = {
    display: "flex",
    flexDirection: "column",
    gap: SPACING_SM,
    width: FULL_WIDTH,
};

const BAR_ROW: IStyle<string> = {
    display: "flex",
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING_SM,
    fontFamily: FONT_STACK,
};

const BAR_LABEL: IStyle<string> = {
    flexShrink: 0,
    width: `calc(${SPACING_XL} * 6)`,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
    fontSize: CAPTION_SIZE_PX,
    color: VAR_TEXT_SECONDARY,
};

const BAR_TRACK: IStyle<string> = {
    display: "flex",
    flexDirection: "row",
    flexGrow: 1,
    height: CAPTION_SIZE_PX,
    borderRadius: `calc(${CAPTION_SIZE_PX} / 2)`,
    backgroundColor: VAR_BORDER,
    overflow: "hidden",
};

const BAR_COUNT: IStyle<string> = {
    flexShrink: 0,
    fontSize: CAPTION_SIZE_PX,
    fontWeight: WEIGHT_SEMIBOLD,
    color: VAR_TEXT_PRIMARY,
};

const fillOf: TGrowOf = (...args) => ({
    flexGrow: args[0],
    minWidth: args[1],
    backgroundColor: VAR_ACCENT,
});

const restOf: TGrowOf = (...args) => ({
    flexGrow: args[0],
    minWidth: args[1],
    backgroundColor: "transparent",
});

export { BAR_COUNT, BAR_LABEL, BAR_ROW, BAR_TRACK, CHART, fillOf, restOf };
