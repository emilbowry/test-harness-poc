import type { IContext } from "../tab-bar/tab-bar.interfaces";
import type { ISetValue } from "../text-input/text-input.interfaces";
import type {
    TCoralRed,
    TDarkBorderRgba,
    TDarkCyan,
    TDarkNavySurface,
    TDeepNavy,
    TPaleGray,
    TPlatinumGray,
    TPureWhite,
    TRoleInspectFill,
    TScrim,
    TSeverityHighFill,
    TStatusClosed,
} from "../tokens/tokens.types";
import type {
    IEvent,
} from "../use-outside-click/use-outside-click.interfaces";
import type { TEventCell } from "../use-outside-click/use-outside-click.types";
import type { IMediaQuery } from "./theme.interfaces";

type TLight = "light";

type TDark = "dark";

type TScheme = TLight | TDark;

type TDarkQuery = "(prefers-color-scheme: dark)";

type TChange = "change";

type TSchemeCell = [TScheme, ISetValue<TScheme>];

type TSchemeContext = IContext<TSchemeCell>;

type TQuery = IMediaQuery | null;

type TQueryCell = [TQuery];

type TIsDark = (...query: TQueryCell) => boolean;

type TFlipDeps = [ISetValue<TScheme>];

type TFlipResult<T extends TFlipDeps, E extends IEvent> = [T, E];

type TFlip<T extends TFlipDeps> = <E extends IEvent>(
    ...event: TEventCell<E>
) => TFlipResult<T, E>;

type TMakeFlip = <T extends TFlipDeps>(...deps: T) => TFlip<T>;

type TLightThemeCss = `:root{--bg:${TPureWhite};--surface:${TPaleGray};${
    "--text-primary:"
}${TDeepNavy};--text-secondary:${TDarkCyan};--border:${TPlatinumGray};${
    "--accent:"
}${TCoralRed};--accent-secondary:${TDarkCyan};${
    "--on-accent:"
}${TPureWhite};--status-open:${TCoralRed};--status-closed:${TStatusClosed};${
    "--severity-high-fill:"
}${TSeverityHighFill};--severity-high-text:${TPureWhite};${
    "--role-inspect-fill:"
}${TRoleInspectFill};--role-inspect-text:${TPureWhite};--scrim:${TScrim}}`;

type TDarkThemeCss = `:root{--bg:${TDeepNavy};${
    "--surface:"
}${TDarkNavySurface};--text-primary:${TPureWhite};${
    "--text-secondary:"
}${TPlatinumGray};--border:${TDarkBorderRgba};--accent:${TCoralRed};${
    "--accent-secondary:"
}${TDarkCyan};--on-accent:${TPureWhite};--status-open:${TCoralRed};${
    "--status-closed:"
}${TStatusClosed};--severity-high-fill:${TSeverityHighFill};${
    "--severity-high-text:"
}${TPureWhite};--role-inspect-fill:${TRoleInspectFill};${
    "--role-inspect-text:"
}${TPureWhite};--scrim:${TScrim}}`;

type TThemeCss = TLightThemeCss | TDarkThemeCss;

type TCssArgs<C extends TThemeCss> = [boolean, C, C];

type TCssOf = <C extends TThemeCss>(...args: TCssArgs<C>) => C;

export type {
    TChange,
    TCssArgs,
    TCssOf,
    TDark,
    TDarkQuery,
    TDarkThemeCss,
    TFlip,
    TFlipDeps,
    TFlipResult,
    TIsDark,
    TLight,
    TLightThemeCss,
    TMakeFlip,
    TQuery,
    TQueryCell,
    TScheme,
    TSchemeCell,
    TSchemeContext,
    TThemeCss,
};
