import { HAIRLINE_PX } from "../tokens/tokens.consts";
import type { IDivider, IDividerColumn } from "./divider.interfaces";
import { columnStyle, ruleStyle } from "./divider.styles";

const Divider: IDivider = (...props) => (
    <hr {...props[0]} aria-hidden style={ruleStyle(HAIRLINE_PX)} />
);

const DividerColumn: IDividerColumn = (...props) => (
    <div
        {...props[0]}
        role="separator"
        aria-orientation="vertical"
        aria-hidden
        style={columnStyle(HAIRLINE_PX)}
    />
);

export { Divider, DividerColumn };
