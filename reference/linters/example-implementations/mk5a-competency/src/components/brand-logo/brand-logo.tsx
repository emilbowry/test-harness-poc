import { useContext } from "react";

import type { TFlag } from "../popover-select/popover-select.types";
import type {
    IChildrenComponent,
} from "../react/react.interfaces";
import { DARK } from "../theme/theme.consts";
import { SchemeContext } from "../theme/theme";
import type { TSchemeCell } from "../theme/theme.types";
import { APP_TITLE } from "../tokens/tokens.consts";
import {
    LOGO_DARK_INK,
    LOGO_HEIGHT,
    LOGO_LIGHT_INK,
    URI_PREFIX,
} from "./brand-logo.consts";
import type {
    TDataUri,
    TInkOf,
    TSvg,
} from "./brand-logo.types";

const inkOf: TInkOf = (...args) => (args[0] ? args[1] : args[2]);

const BrandLogo: IChildrenComponent = (...props) => {
    const cell: TSchemeCell = useContext(SchemeContext);
    const on: TFlag = cell[0] === DARK;
    const ink: TSvg = inkOf(on, LOGO_LIGHT_INK, LOGO_DARK_INK);
    const src: TDataUri = `${URI_PREFIX}${encodeURIComponent(ink)}`;
    return (
        <span>
            <img src={src} height={LOGO_HEIGHT} alt={APP_TITLE} />
            {props[0].children}
        </span>
    );
};

export { BrandLogo };
