import type { IStyle } from "../style/style.interfaces";
import type { TIndex } from "../tab-bar/tab-bar.types";
import { SPACING_XL } from "../tokens/tokens.consts";
import { DONUT_FAT } from "./donut-chart.consts";
import type { TSliceOf } from "./donut-chart.types";

const DONUT: IStyle<string> = {
    width: `calc(${SPACING_XL} * 9)`,
    flexShrink: 0,
    transform: "rotate(-90deg)",
};

const sliceOf: TSliceOf = (...args) => {
    const rest: TIndex = args[2] - args[0];
    return {
        fill: "none",
        stroke: args[3],
        strokeWidth: DONUT_FAT,
        strokeDasharray: `${String(args[0])} ${String(rest)}`,
        strokeDashoffset: -args[1],
    };
};

export { DONUT, sliceOf };
