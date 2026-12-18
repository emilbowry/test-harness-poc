import { useEffect, useState } from "react";

import type { TUpdater } from "./counter.types";
import type { IChildrenComponent } from "./react.interfaces";
import type { IWindowListener } from "./window-counter.interfaces";
import type {
    TMakeWindowHandler,
    TMakeWindowListenerEffect,
} from "./window-counter.types";

const incrementWindowCount: TUpdater<number> = (...prev) => prev[0] + 1;

const makeWindowHandler: TMakeWindowHandler = (...deps) => (...event) => {
    deps[0](deps[1]);
    return [deps, event[0]];
};

const makeWindowRemove: TMakeWindowListenerEffect = (...deps) => [
    function () {
        window.removeEventListener("keydown", deps[0]);
    },
    deps,
];

const makeWindowListen: TMakeWindowListenerEffect = (...deps) => [
    function () {
        window.addEventListener("keydown", deps[0]);
        return makeWindowRemove(deps[0])[0];
    },
    deps,
];

const WindowCounter: IChildrenComponent = (...props) => {
    const [count, setCount] = useState(0);
    const listener: IWindowListener = makeWindowHandler(
        setCount,
        incrementWindowCount,
    );
    useEffect(...makeWindowListen(listener));
    return (
        <span>
            {props[0].children}
            {count}
        </span>
    );
};

export { WindowCounter };
