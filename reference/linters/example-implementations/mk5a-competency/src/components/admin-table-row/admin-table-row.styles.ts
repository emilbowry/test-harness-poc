import { MICRO_LABEL_TRACKING } from "../form-field/form-field.consts";
import { pillStyle } from "../pill-geometry/pill-geometry.styles";
import type { IStyle } from "../style/style.interfaces";
import type { TStyleFactory } from "../style/style.types";
import {
    BODY2_SIZE_PX,
    CAPTION_SIZE_PX,
    FONT_STACK,
    FONT_WEIGHT_MEDIUM,
    HAIRLINE_PX,
    VAR_SURFACE,
    VAR_BORDER,
    VAR_BG,
    VAR_ROLE_INSPECT_FILL,
    VAR_ROLE_INSPECT_TEXT,
    VAR_TEXT_PRIMARY,
    VAR_TEXT_SECONDARY,
    SPACING_LG,
    SPACING_MD,
    WEIGHT_SEMIBOLD,
    ZERO_PX,
} from "../tokens/tokens.consts";
import { GRID_COLUMNS } from "./admin-table-row.consts";

const ROW_BASE: IStyle<string> = {
    display: "grid",
    gridTemplateColumns: GRID_COLUMNS,
    columnGap: SPACING_MD,
    alignItems: "center",
    boxSizing: "border-box",
    paddingTop: SPACING_MD,
    paddingBottom: SPACING_MD,
    paddingLeft: SPACING_LG,
    paddingRight: SPACING_LG,
    borderBottomStyle: "solid",
    borderBottomWidth: HAIRLINE_PX,
    borderBottomColor: VAR_BORDER,
    backgroundColor: VAR_BG,
    fontFamily: FONT_STACK,
};

const ROW_STRIPED: IStyle<string> = {
    ...ROW_BASE,
    backgroundColor: VAR_SURFACE,
};

const CELL: IStyle<string> = {
    minWidth: ZERO_PX,
    overflow: "hidden",
    whiteSpace: "nowrap",
    textOverflow: "ellipsis",
    color: VAR_TEXT_PRIMARY,
    fontSize: BODY2_SIZE_PX,
    fontFamily: FONT_STACK,
};

const HEAD_CELL: IStyle<string> = {
    ...CELL,
    fontSize: CAPTION_SIZE_PX,
    fontWeight: WEIGHT_SEMIBOLD,
    color: VAR_TEXT_SECONDARY,
    textTransform: "uppercase",
    letterSpacing: MICRO_LABEL_TRACKING,
};

const statusPillStyle: TStyleFactory = (...args) => ({
    ...pillStyle(args[0]),
    display: "inline-flex",
    alignItems: "center",
    backgroundColor: VAR_ROLE_INSPECT_FILL,
    color: VAR_ROLE_INSPECT_TEXT,
    fontSize: CAPTION_SIZE_PX,
    fontWeight: FONT_WEIGHT_MEDIUM,
    fontFamily: FONT_STACK,
    whiteSpace: "nowrap",
});

export { CELL, HEAD_CELL, ROW_BASE, ROW_STRIPED, statusPillStyle };
