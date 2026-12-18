import { useReducer } from "react";

import { CounterButton } from "./CounterButton";
import type { IChildrenComponent } from "./react.interfaces";
import type { TMakeDispatch, TReduceCount } from "./reducer-counter.types";

const reduceCount: TReduceCount = (...args) => args[0] + args[1];

const makeDispatch: TMakeDispatch = (...deps) => [
    function () {
        deps[0](deps[1]);
    },
    deps,
];
// workable short term sln for Kleisli category, 
// still a little meh and inelegant
const ReducerCounter: IChildrenComponent = (...props) => {
    const [count, dispatch] = useReducer(reduceCount, 0);
    const click: VoidFunction = makeDispatch(dispatch, 1)[0];
    return (
        <span>
            {props[0].children}
            <CounterButton onClick={click}>{count}</CounterButton>
        </span>
    );
};

export { ReducerCounter };
