import { useEffect, useState } from "react";

import type { IChildrenComponent } from "./react.interfaces";
import type {
    TMakeClear,
    TMakeTick,
    TSucc,
    TTimerId,
} from "./ticker.types";

const succ: TSucc = (...prev) => prev[0] + 1;

const makeTick: TMakeTick = (...deps) => [
    function () {
        deps[0](succ);
    },
    deps,
];

const makeClear: TMakeClear = (...deps) => [
    function () {
        clearInterval(deps[0]);
    },
    deps,
];

const makeTimer: TMakeTick = (...deps) => [
    function () {
        const tick: TMakeTick = makeTick;
        const id: TTimerId = setInterval(tick(deps[0])[0], 1000); 
        return makeClear(id)[0];
    },
    deps,
];

const Ticker: IChildrenComponent = (...props) => {
    const [count, setCount] = useState(0);
    useEffect(...makeTimer(setCount));
    return (
        <span>
            {props[0].children}
            {count}
        </span>
    );
};

export { Ticker };
