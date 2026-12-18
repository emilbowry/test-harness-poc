import { useState } from "react";

import { CounterButton } from "./CounterButton";
import type { TMakeClick, TUpdater } from "./counter.types";
import type { IChildrenComponent } from "./react.interfaces";

const increment: TUpdater<number> = (...prev) => prev[0] + 1;

const makeClick: TMakeClick = (...args) => [
    function () {
        args[0](args[1]);
    },
    args,
];

const Counter: IChildrenComponent = (...props) => {
    const [count, setCount] = useState(0);
    const click: VoidFunction = makeClick(setCount, increment)[0];

    return (
        <span>
            {props[0].children}
            <CounterButton onClick={click}>{count}</CounterButton>
        </span>
    );
};



export { Counter };
