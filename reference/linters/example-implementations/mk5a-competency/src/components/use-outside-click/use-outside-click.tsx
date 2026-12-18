import { useEffect } from "react";

import { MOUSEDOWN } from "./use-outside-click.consts";
import type { IListener } from "./use-outside-click.interfaces";
import type {
    TIsInPath,
    TIsLive,
    TMakeHandler,
    TMakeProbe,
    TMakeRemove,
    TMakeSetup,
    TPath,
    TProbe,
    TUseOutsideClick,
} from "./use-outside-click.types";

const isLive: TIsLive = (...enabled) =>
    enabled[0] && typeof document !== "undefined";

const makeProbe: TMakeProbe = (...path) => (...ref) =>
    ref[0].current !== null && path[0].includes(ref[0].current);

const isInPath: TIsInPath = (...args) => {
    const probe: TProbe = makeProbe(args[1]);
    return args[0].some(probe);
};

const makeHandler: TMakeHandler = (...deps) => (...event) => {
    const path: TPath = event[0].composedPath();
    if (!isInPath(deps[0], path)) {
        deps[1]();
    }
    return [deps, event[0]];
};

const makeRemove: TMakeRemove = (...deps) => [
    function () {
        document.removeEventListener(MOUSEDOWN, deps[0]);
    },
    deps,
];

const makeSetup: TMakeSetup = (...deps) => [
    function () {
        if (isLive(deps[1])) {
            document.addEventListener(MOUSEDOWN, deps[0]);
        }
        return makeRemove(deps[0])[0];
    },
    deps,
];

const useOutsideClick: TUseOutsideClick = (...args) => {
    const listener: IListener = makeHandler(args[0], args[1]);
    useEffect(...makeSetup(listener, args[2]));
    return isLive(args[2]);
};

export { useOutsideClick };
