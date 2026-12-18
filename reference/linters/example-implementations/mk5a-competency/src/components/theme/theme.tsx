import { createContext, useEffect, useState } from "react";

import type { TFlag } from "../popover-select/popover-select.types";
import type {
    IChildrenComponent,
} from "../react/react.interfaces";
import type { ISetValue } from "../text-input/text-input.interfaces";
import type {
    IListener,
} from "../use-outside-click/use-outside-click.interfaces";
import type {
    TMakeRemove,
} from "../use-outside-click/use-outside-click.types";
import {
    CHANGE,
    DARK,
    DARK_QUERY,
    DARK_THEME_CSS,
    LIGHT,
    LIGHT_THEME_CSS,
} from "./theme.consts";
import type {
    TCssOf,
    TIsDark,
    TMakeFlip,
    TQuery,
    TScheme,
    TSchemeCell,
    TSchemeContext,
    TThemeCss,
} from "./theme.types";

const NOOP: ISetValue<TScheme> = (...rest) => rest[0];

const CAN_PROBE: TFlag =
    typeof window !== "undefined" && window.matchMedia !== undefined;

const QUERY: TQuery = CAN_PROBE ? window.matchMedia(DARK_QUERY) : null;

const isDark: TIsDark = (...query) =>
    query[0] !== null && query[0].matches;

const cssOf: TCssOf = (...args) => (args[0] ? args[1] : args[2]);

const makeFlip: TMakeFlip = (...deps) => (...event) => {
    const dark: TFlag = isDark(QUERY);
    const next: TScheme = dark ? DARK : LIGHT;
    deps[0](next);
    return [deps, event[0]];
};

const makeRemove: TMakeRemove = (...deps) => [
    function () {
        if (QUERY !== null) {
            QUERY.removeEventListener(CHANGE, deps[0]);
        }
    },
    deps,
];

const makeSetup: TMakeRemove = (...deps) => [
    function () {
        if (QUERY !== null) {
            QUERY.addEventListener(CHANGE, deps[0]);
        }
        return makeRemove(deps[0])[0];
    },
    deps,
];

const SchemeContext: TSchemeContext = createContext<TSchemeCell>([
    LIGHT,
    NOOP,
]);

const WithTheme: IChildrenComponent = (...props) => {
    const dark: TFlag = isDark(QUERY);
    const start: TScheme = dark ? DARK : LIGHT;
    const cell: TSchemeCell = useState<TScheme>(start);
    const flip: IListener = makeFlip(cell[1]);
    const on: TFlag = cell[0] === DARK;
    const sheet: TThemeCss = cssOf(on, DARK_THEME_CSS, LIGHT_THEME_CSS);
    useEffect(...makeSetup(flip));
    return (
        <SchemeContext value={cell}>
            <style>{sheet}</style>
            {props[0].children}
        </SchemeContext>
    );
};

export { SchemeContext, WithTheme };
