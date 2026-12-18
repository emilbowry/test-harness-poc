import { useContext, useEffect } from "react";
import { createPortal } from "react-dom";

import { OpenContext } from "../disclosure/disclosure";
import type { TOpenCell } from "../disclosure/disclosure.types";
import { EMPTY } from "../popover-select/popover-select.consts";
import type {
    IChildrenComponent,
} from "../react/react.interfaces";
import { KEYDOWN } from "../use-focus-trap/use-focus-trap.consts";
import type { TIsKey } from "../use-focus-trap/use-focus-trap.types";
import type { TIsLive } from "../use-outside-click/use-outside-click.types";
import { ESCAPE, HIDDEN, OFF } from "./overlay.consts";
import { SCRIM } from "./overlay.styles";
import type {
    TEsc,
    TEscDeps,
    TMakeEsc,
    TMakeEscArm,
    TMakeEscDisarm,
    TMakeLock,
} from "./overlay.types";

const isLive: TIsLive = (...enabled) =>
    enabled[0] && typeof document !== "undefined";

const isEscape: TIsKey = (...event) => event[0].key === ESCAPE;

const makeEsc: TMakeEsc = (...deps) => (...event) => {
    if (isEscape(event[0])) {
        deps[0](OFF);
    }
    return [deps, event[0]];
};

const makeEscDisarm: TMakeEscDisarm = (...deps) => [
    function () {
        document.removeEventListener(KEYDOWN, deps[0]);
    },
    deps,
];

const makeEscArm: TMakeEscArm = (...deps) => [
    function () {
        if (isLive(deps[1])) {
            document.addEventListener(KEYDOWN, deps[0]);
        }
        return makeEscDisarm(deps[0])[0];
    },
    deps,
];

const makeUnlock: TMakeLock = (...deps) => [
    function () {
        if (isLive(deps[0])) {
            document.body.style.overflow = EMPTY;
        }
    },
    deps,
];

const makeLock: TMakeLock = (...deps) => [
    function () {
        if (isLive(deps[0])) {
            document.body.style.overflow = HIDDEN;
        }
        return makeUnlock(deps[0])[0];
    },
    deps,
];

const Sheet: IChildrenComponent = (...props) => (
    <div style={SCRIM}>{props[0].children}</div>
);

const OverlayPortal: IChildrenComponent = (...props) =>
    typeof document !== "undefined" ? (
        createPortal(<Sheet>{props[0].children}</Sheet>, document.body)
    ) : (
        <Sheet>{props[0].children}</Sheet>
    );

const Overlay: IChildrenComponent = (...props) => {
    const cell: TOpenCell = useContext(OpenContext);
    const esc: TEsc<TEscDeps> = makeEsc(cell[1]);
    useEffect(...makeEscArm(esc, cell[0]));
    useEffect(...makeLock(cell[0]));
    return cell[0] ? (
        <OverlayPortal>{props[0].children}</OverlayPortal>
    ) : null;
};

export { Overlay };
