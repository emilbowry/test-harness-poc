import { useEffect } from "react";

import type { TFlag } from "../popover-select/popover-select.types";
import type {
    TIsLive,
    TProbeCell,
} from "../use-outside-click/use-outside-click.types";
import { FOCUS_QUERY, KEYDOWN, TAB } from "./use-focus-trap.consts";
import type {
    IFocusable,
    IFoundList,
} from "./use-focus-trap.interfaces";
import type {
    TEls,
    TGo,
    TIsKey,
    TMakeArm,
    TMakeDisarm,
    TMakeTrap,
    TMaybeActive,
    TMaybeOf,
    TPeek,
    TPickEl,
    TPickWrap,
    TTrap,
    TUseFocusTrap,
    TWrap,
} from "./use-focus-trap.types";

const isLive: TIsLive = (...enabled) =>
    enabled[0] && typeof document !== "undefined";

const isTab: TIsKey = (...event) => event[0].key === TAB;

const firstOf: TPeek = (...els) => els[0][0] ?? null;

const lastOf: TPeek = (...els) => els[0][els[0].length - 1] ?? null;

const pickEl: TPickEl = (...args) => (args[0] ? args[1] : args[2]);

const pickWrap: TPickWrap = (...args) =>
    args[0] === args[1] ? args[2] : null;

const goTo: TGo = (...args) => {
    if (args[0] !== null) {
        args[1].preventDefault();
        args[0].focus();
    }
    return [args[0], args[1]];
};

const wrap: TWrap = (...args) => {
    const scope: IFocusable = args[0].current ?? document.body;
    const found: IFoundList<IFocusable> =
        scope.querySelectorAll<IFocusable>(FOCUS_QUERY);
    const els: TEls = Array.from(found);
    const back: TFlag = args[1].shiftKey;
    const first: TMaybeOf<IFocusable> = firstOf(els);
    const last: TMaybeOf<IFocusable> = lastOf(els);
    const edge: TMaybeOf<IFocusable> = pickEl(back, first, last);
    const dest: TMaybeOf<IFocusable> = pickEl(back, last, first);
    const at: TMaybeActive = document.activeElement;
    const go: TMaybeOf<IFocusable> = pickWrap(edge, at, dest);
    return goTo(go, args[1]);
};

const makeTrap: TMakeTrap = (...deps) => (...event) => {
    if (isTab(event[0])) {
        wrap(deps[0], event[0]);
    }
    return [deps, event[0]];
};

const makeDisarm: TMakeDisarm = (...deps) => [
    function () {
        document.removeEventListener(KEYDOWN, deps[0]);
    },
    deps,
];

const makeArm: TMakeArm = (...deps) => [
    function () {
        if (isLive(deps[1])) {
            document.addEventListener(KEYDOWN, deps[0]);
        }
        return makeDisarm(deps[0])[0];
    },
    deps,
];

const useFocusTrap: TUseFocusTrap = (...args) => {
    const trap: TTrap<TProbeCell> = makeTrap(args[0]);
    useEffect(...makeArm(trap, args[1]));
    return isLive(args[1]);
};

export { useFocusTrap };
